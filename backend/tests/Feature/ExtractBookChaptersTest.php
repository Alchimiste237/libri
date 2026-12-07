<?php

namespace Tests\Feature;

use App\Jobs\ExtractBookChapters;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class ExtractBookChaptersTest extends TestCase
{
    use RefreshDatabase;

    public function test_upload_dispatches_extraction_job(): void
    {
        Queue::fake();

        $author = User::factory()->author()->create();
        $this->actingAs($author);

        // Valid-enough probe: a real zip with OPF so assertReadable passes.
        $epubPath = tempnam(sys_get_temp_dir(), 'epub').'.epub';
        $zip = new \ZipArchive;
        $zip->open($epubPath, \ZipArchive::CREATE | \ZipArchive::OVERWRITE);
        $zip->addFromString('mimetype', 'application/epub+zip');
        $zip->addFromString('META-INF/container.xml', <<<'XML'
<?xml version="1.0"?>
<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>
XML);
        $zip->addFromString('OEBPS/content.opf', <<<'XML'
<?xml version="1.0"?>
<package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="id">
  <metadata><dc:title xmlns:dc="http://purl.org/dc/elements/1.1/">T</dc:title></metadata>
  <manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/></manifest>
  <spine><itemref idref="c1"/></spine>
</package>
XML);
        $zip->addFromString('OEBPS/c1.xhtml', '<html><body><h1>One</h1><p>'.str_repeat('Word ', 80).'</p></body></html>');
        $zip->close();

        $file = new UploadedFile($epubPath, 'book.epub', 'application/epub+zip', null, true);

        $response = $this->post('/api/author/books', [
            'title' => 'Queued Book',
            'description' => 'Desc',
            'language' => 'en',
            'copyright_declared' => '1',
            'file' => $file,
        ]);

        $response->assertCreated();
        Queue::assertPushed(ExtractBookChapters::class, 1);
    }
}
