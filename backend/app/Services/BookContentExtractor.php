<?php

namespace App\Services;

use App\Models\BookChapter;
use Illuminate\Validation\ValidationException;
use Smalot\PdfParser\Parser;
use Throwable;
use ZipArchive;

/**
 * Turns an uploaded PDF/EPUB into ordered text chapters for the web reader.
 * The original file is never exposed; only these normalized chapters are served.
 */
class BookContentExtractor
{
    private const MIN_EPUB_CHAPTER_CHARS = 200;

    /**
     * @return array<int, array{title: string, content: string}>
     *
     * @throws ValidationException
     */
    public function extract(string $absolutePath, string $format): array
    {
        try {
            $chapters = match (strtolower($format)) {
                'epub' => $this->extractEpub($absolutePath),
                'pdf' => $this->extractPdf($absolutePath),
                default => throw ValidationException::withMessages([
                    'file' => 'Only PDF and EPUB files are supported.',
                ]),
            };
        } catch (ValidationException $e) {
            throw $e;
        } catch (Throwable $e) {
            report($e);

            throw ValidationException::withMessages([
                'file' => 'We could not read that file. Please check it is a valid '.strtoupper($format).'.',
            ]);
        }

        $chapters = array_values(array_filter($chapters, fn (array $chapter) => trim($chapter['content']) !== ''));

        if ($chapters === []) {
            throw ValidationException::withMessages([
                'file' => 'No readable text was found. Scanned/image-only files cannot be published yet.',
            ]);
        }

        return $chapters;
    }

    /**
     * Cheap synchronous probe so unreadable uploads fail the HTTP request
     * with a 422 before a book row or queue job is created.
     *
     * @throws ValidationException
     */
    public function assertReadable(string $absolutePath, string $format): void
    {
        try {
            match (strtolower($format)) {
                'epub' => $this->probeEpub($absolutePath),
                'pdf' => $this->probePdf($absolutePath),
                default => throw ValidationException::withMessages([
                    'file' => 'Only PDF and EPUB files are supported.',
                ]),
            };
        } catch (ValidationException $e) {
            throw $e;
        } catch (Throwable $e) {
            report($e);

            throw ValidationException::withMessages([
                'file' => 'We could not read that file. Please check it is a valid '.strtoupper($format).'.',
            ]);
        }
    }

    private function probeEpub(string $path): void
    {
        $zip = new ZipArchive;

        if ($zip->open($path) !== true) {
            throw new \RuntimeException('Unable to open EPUB archive.');
        }

        try {
            $this->findOpfPath($zip);
        } finally {
            $zip->close();
        }
    }

    private function probePdf(string $path): void
    {
        $header = file_get_contents($path, false, null, 0, 5);

        if ($header === false || ! str_starts_with($header, '%PDF')) {
            throw new \RuntimeException('File is not a PDF.');
        }
    }

    /**
     * @return array<int, array{title: string, content: string}>
     */
    private function extractEpub(string $path): array
    {
        $zip = new ZipArchive;

        if ($zip->open($path) !== true) {
            throw new \RuntimeException('Unable to open EPUB archive.');
        }

        try {
            $opfPath = $this->findOpfPath($zip);
            $opf = simplexml_load_string($zip->getFromName($opfPath) ?: '');

            if (! $opf) {
                throw new \RuntimeException('Invalid EPUB package document.');
            }

            $opfDir = trim(dirname($opfPath), '.');
            $opfDir = $opfDir === '/' ? '' : $opfDir;

            $opf->registerXPathNamespace('opf', 'http://www.idpf.org/2007/opf');

            $manifest = [];
            foreach ($opf->xpath('//opf:manifest/opf:item') ?: [] as $item) {
                $id = (string) $item['id'];
                $manifest[$id] = [
                    'href' => (string) $item['href'],
                    'type' => (string) $item['media-type'],
                ];
            }

            $spineIds = [];
            foreach ($opf->xpath('//opf:spine/opf:itemref') ?: [] as $ref) {
                $spineIds[] = (string) $ref['idref'];
            }

            $chapters = [];
            $pending = null;

            foreach ($spineIds as $id) {
                if (! isset($manifest[$id])) {
                    continue;
                }

                $item = $manifest[$id];
                if (! in_array($item['type'], ['application/xhtml+xml', 'text/html'], true)) {
                    continue;
                }

                $entry = $this->resolveZipPath($opfDir, $item['href']);
                $html = $zip->getFromName($entry);

                if ($html === false) {
                    continue;
                }

                [$title, $text] = $this->htmlToText($html);
                $text = BookChapter::normalizeText($text);

                if ($text === '') {
                    continue;
                }

                if (mb_strlen($text) < self::MIN_EPUB_CHAPTER_CHARS) {
                    // Cover pages, copyright pages, section dividers: append to the
                    // neighbouring chapter instead of publishing fragments.
                    if ($pending !== null) {
                        $pending['content'] .= "\n\n".$text;
                    } else {
                        $pending = ['title' => $title, 'content' => $text];
                    }

                    continue;
                }

                if ($pending !== null) {
                    $pending['content'] .= "\n\n".$text;
                    $chapters[] = $pending;
                    $pending = null;

                    continue;
                }

                $chapters[] = ['title' => $title, 'content' => $text];
            }

            if ($pending !== null) {
                $chapters[] = $pending;
            }

            return $chapters;
        } finally {
            $zip->close();
        }
    }

    private function findOpfPath(ZipArchive $zip): string
    {
        $container = $zip->getFromName('META-INF/container.xml');
        $xml = $container ? @simplexml_load_string($container) : false;

        if ($xml) {
            $xml->registerXPathNamespace('c', 'urn:oasis:names:tc:opendocument:xmlns:container');
            $rootfiles = $xml->xpath('//c:rootfile');
            if (! empty($rootfiles)) {
                return ltrim((string) $rootfiles[0]['full-path'], '/');
            }
        }

        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = $zip->getNameIndex($i);
            if ($name && str_ends_with(strtolower($name), '.opf')) {
                return $name;
            }
        }

        throw new \RuntimeException('EPUB has no package document.');
    }

    /**
     * @return array{0: string, 1: string}
     */
    private function htmlToText(string $html): array
    {
        $html = mb_convert_encoding($html, 'UTF-8', 'auto');

        $dom = new \DOMDocument;
        libxml_use_internal_errors(true);
        $dom->loadHTML('<?xml encoding="utf-8" ?>'.$html, LIBXML_NOWARNING | LIBXML_NOERROR);
        libxml_clear_errors();

        $title = '';

        foreach (['h1', 'h2', 'h3', 'title'] as $tag) {
            $nodes = $dom->getElementsByTagName($tag);
            if ($nodes->length > 0) {
                $title = trim(preg_replace('/\s+/', ' ', $nodes->item(0)->textContent) ?? '');
                if ($title !== '') {
                    break;
                }
            }
        }

        $body = $dom->getElementsByTagName('body')->item(0);
        $text = $body ? $body->textContent : $dom->textContent;

        // Convert block boundaries into paragraph breaks.
        $text = preg_replace('/\s+/u', ' ', $text) ?? $text;
        $text = preg_replace('/(?:\[[0-9]+\])/', '', $text) ?? $text;
        $text = trim($text);

        return [$title !== '' ? $title : 'Chapter', $text];
    }

    private function resolveZipPath(string $baseDir, string $href): string
    {
        $href = rawurldecode(parse_url($href, PHP_URL_PATH) ?: $href);
        $path = $baseDir !== '' ? $baseDir.'/'.$href : $href;

        $parts = [];
        foreach (explode('/', str_replace('\\', '/', $path)) as $part) {
            if ($part === '' || $part === '.') {
                continue;
            }
            if ($part === '..') {
                array_pop($parts);

                continue;
            }
            $parts[] = $part;
        }

        return implode('/', $parts);
    }

    /**
     * @return array<int, array{title: string, content: string}>
     */
    private function extractPdf(string $path): array
    {
        $document = (new Parser)->parseFile($path);
        $pages = $document->getPages();

        $chapters = [];
        $chunk = [];
        $chunkStart = 1;
        $perChapter = 8;

        foreach ($pages as $index => $page) {
            $text = BookChapter::normalizeText($page->getText());

            if ($text !== '') {
                $chunk[] = $text;
            }

            if (count($chunk) >= $perChapter) {
                $end = $index + 1;
                $chapters[] = [
                    'title' => "Pages {$chunkStart}–{$end}",
                    'content' => implode("\n\n", $chunk),
                ];
                $chunk = [];
                $chunkStart = $end + 1;
            }
        }

        if ($chunk !== []) {
            $count = count($pages);
            $chapters[] = [
                'title' => $chunkStart === $count
                    ? "Page {$count}"
                    : "Pages {$chunkStart}–{$count}",
                'content' => implode("\n\n", $chunk),
            ];
        }

        return $chapters;
    }
}
