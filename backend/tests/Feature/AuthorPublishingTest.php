<?php

namespace Tests\Feature;

use App\Models\Book;
use App\Models\BookChapter;
use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;
use ZipArchive;

class AuthorPublishingTest extends TestCase
{
    use RefreshDatabase;

    public function test_an_author_can_upload_an_epub_which_becomes_readable_chapters(): void
    {
        Storage::fake('local');
        Storage::fake('public');

        $author = User::factory()->author()->create();
        $category = Category::factory()->create();
        Sanctum::actingAs($author);

        $response = $this->post('/api/author/books', [
            'title' => 'Salt and Light',
            'description' => 'A story about returning home.',
            'category_id' => $category->id,
            'language' => 'en',
            'copyright_declared' => '1',
            'file' => $this->makeEpub([
                'The Return' => str_repeat('Amina walked back into the town she had left as a child. ', 10),
                'The Market' => str_repeat('The market had not changed, though the names had. ', 10),
            ]),
        ], ['Accept' => 'application/json']);

        $response->assertCreated()->assertJsonPath('data.status', 'draft');

        $book = Book::firstOrFail();

        $this->assertSame(2, $book->chapters()->count());
        $this->assertSame('The Return', $book->chapters()->orderBy('position')->first()->title);
        $this->assertGreaterThan(0, (int) $book->word_count);
        $this->assertNotNull($book->file_path);
        Storage::disk('local')->assertExists($book->file_path);
        $this->assertStringNotContainsString($book->file_path, $response->getContent());

        // Drafts are not public.
        $this->getJson('/api/books')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_a_submitted_book_needs_admin_approval_before_it_appears_publicly(): void
    {
        $author = User::factory()->author()->create();
        $book = Book::factory()->draft()->create([
            'author_id' => $author->id,
            'copyright_declared' => true,
        ]);
        BookChapter::create([
            'book_id' => $book->id,
            'position' => 1,
            'title' => 'Chapter one',
            'content' => str_repeat('Words. ', 50),
            'word_count' => 50,
        ]);

        Sanctum::actingAs($author);

        $this->postJson("/api/author/books/{$book->slug}/submit")->assertOk();
        $this->assertSame('pending', $book->fresh()->status);

        $this->getJson('/api/books')->assertJsonCount(0, 'data');

        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $this->postJson("/api/admin/books/{$book->slug}/approve")
            ->assertOk()
            ->assertJsonPath('data.status', 'published');

        $this->assertNotNull($book->fresh()->published_at);
        $this->getJson('/api/books')->assertJsonCount(1, 'data');
    }

    public function test_a_rejected_book_includes_a_reason_and_can_be_resubmitted(): void
    {
        $author = User::factory()->author()->create();
        $book = Book::factory()->pending()->create(['author_id' => $author->id]);
        BookChapter::create([
            'book_id' => $book->id,
            'position' => 1,
            'title' => 'Chapter one',
            'content' => str_repeat('Words. ', 50),
            'word_count' => 50,
        ]);

        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $this->postJson("/api/admin/books/{$book->slug}/reject", [
            'reason' => 'The cover contains a watermark from another publisher.',
        ])->assertOk()->assertJsonPath('data.status', 'rejected');

        Sanctum::actingAs($author);

        $this->getJson('/api/author/books')
            ->assertOk()
            ->assertJsonPath('data.0.status', 'rejected')
            ->assertJsonPath('data.0.rejection_reason', 'The cover contains a watermark from another publisher.');

        $this->postJson("/api/author/books/{$book->slug}/submit")
            ->assertOk()
            ->assertJsonPath('data.status', 'pending');

        $this->assertNull($book->fresh()->rejection_reason);
    }

    public function test_books_without_a_copyright_declaration_cannot_be_submitted(): void
    {
        $author = User::factory()->author()->create();
        $book = Book::factory()->draft()->create([
            'author_id' => $author->id,
            'copyright_declared' => false,
        ]);
        Sanctum::actingAs($author);

        $this->postJson("/api/author/books/{$book->slug}/submit")->assertStatus(422);
    }

    public function test_a_scanned_unreadable_file_is_rejected(): void
    {
        Storage::fake('local');
        Storage::fake('public');

        $author = User::factory()->author()->create();
        Sanctum::actingAs($author);

        $path = tempnam(sys_get_temp_dir(), 'bad').'.epub';
        file_put_contents($path, 'this is not a zip archive');
        $file = new UploadedFile($path, 'broken.epub', 'application/epub+zip', null, true);

        $this->post('/api/author/books', [
            'title' => 'Broken File',
            'description' => 'Should fail.',
            'language' => 'en',
            'file' => $file,
        ], ['Accept' => 'application/json'])->assertStatus(422);

        $this->assertSame(0, Book::count());
        $this->assertSame([], Storage::disk('local')->allFiles());
    }

    private function makeEpub(array $chapters): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'epub').'.epub';
        $zip = new ZipArchive;
        $zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE);

        $manifest = '';
        $spine = '';
        $index = 1;

        foreach ($chapters as $title => $body) {
            $id = 'ch'.$index;
            $manifest .= '<item id="'.$id.'" href="'.$id.'.xhtml" media-type="application/xhtml+xml"/>';
            $spine .= '<itemref idref="'.$id.'"/>';
            $zip->addFromString("OEBPS/{$id}.xhtml", '<?xml version="1.0" encoding="utf-8"?>
                <html xmlns="http://www.w3.org/1999/xhtml"><head><title>'.$title.'</title></head>
                <body><h1>'.$title.'</h1><p>'.htmlspecialchars($body).'</p></body></html>');
            $index++;
        }

        $zip->addFromString('mimetype', 'application/epub+zip');
        $zip->addFromString('META-INF/container.xml', '<?xml version="1.0"?>
            <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
              <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
            </container>');
        $zip->addFromString('OEBPS/content.opf', '<?xml version="1.0" encoding="utf-8"?>
            <package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
              <metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Test</dc:title></metadata>
              <manifest>'.$manifest.'</manifest>
              <spine>'.$spine.'</spine>
            </package>');

        $zip->close();

        return new UploadedFile($path, 'sample.epub', 'application/epub+zip', null, true);
    }
}
