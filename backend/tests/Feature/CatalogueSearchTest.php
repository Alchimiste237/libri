<?php

namespace Tests\Feature;

use App\Models\Book;
use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CatalogueSearchTest extends TestCase
{
    use RefreshDatabase;

    public function test_search_matches_title_description_and_isbn(): void
    {
        $author = User::factory()->author()->create(['name' => 'Zora Neale']);
        $match = Book::factory()->create([
            'author_id' => $author->id,
            'title' => 'Their Eyes Were Watching God',
            'description' => 'A classic novel about Janie Crawford.',
            'isbn' => '9780061120060',
        ]);
        Book::factory()->create([
            'author_id' => $author->id,
            'title' => 'Unrelated Cooking Guide',
            'description' => 'Recipes and kitchen tips.',
            'isbn' => '9780000000001',
        ]);

        $byTitle = $this->getJson('/api/books?q=watching')->assertOk();
        $this->assertSame($match->id, $byTitle->json('data.0.id'));

        $byIsbn = $this->getJson('/api/books?q=9780061120060')->assertOk();
        $this->assertSame($match->id, $byIsbn->json('data.0.id'));

        $byKeyword = $this->getJson('/api/books?q=Crawford')->assertOk();
        $this->assertSame($match->id, $byKeyword->json('data.0.id'));
    }

    public function test_search_matches_author_name_and_pen_name(): void
    {
        $author = User::factory()->author()->create([
            'name' => 'Ada Nkemdirim',
        ]);
        $author->authorProfile()->update(['pen_name' => 'A. Sea Writer']);

        $book = Book::factory()->create([
            'author_id' => $author->id,
            'title' => 'Quiet Harbor',
            'description' => 'Stories by the coast.',
        ]);

        $byName = $this->getJson('/api/books?q=Nkemdirim')->assertOk();
        $this->assertSame($book->id, $byName->json('data.0.id'));

        $byPen = $this->getJson('/api/books?q=Sea%20Writer')->assertOk();
        $this->assertSame($book->id, $byPen->json('data.0.id'));
    }

    public function test_search_only_returns_published_books(): void
    {
        $author = User::factory()->author()->create();
        Book::factory()->draft()->create([
            'author_id' => $author->id,
            'title' => 'Hidden Draft Manuscript',
        ]);
        $published = Book::factory()->create([
            'author_id' => $author->id,
            'title' => 'Visible Published Book',
        ]);

        $response = $this->getJson('/api/books?q=Manuscript')->assertOk();
        $this->assertSame([], $response->json('data'));

        $this->getJson('/api/books?q=Published')
            ->assertOk()
            ->assertJsonPath('data.0.id', $published->id);
    }

    public function test_search_without_results_returns_empty_page(): void
    {
        Book::factory()->count(2)->create();

        $this->getJson('/api/books?q=zzzz-no-such-book')
            ->assertOk()
            ->assertJsonPath('data', [])
            ->assertJsonPath('meta.total', 0);
    }

    public function test_search_combines_with_category_and_language_filters(): void
    {
        $category = Category::factory()->create(['slug' => 'fiction']);
        $author = User::factory()->author()->create();
        $match = Book::factory()->create([
            'author_id' => $author->id,
            'category_id' => $category->id,
            'language' => 'en',
            'title' => 'Ocean Wind Fiction',
        ]);
        Book::factory()->create([
            'author_id' => $author->id,
            'category_id' => $category->id,
            'language' => 'fr',
            'title' => 'Ocean Wind French',
        ]);

        $this->getJson('/api/books?q=Ocean&category=fiction&language=en')
            ->assertOk()
            ->assertJsonPath('data.0.id', $match->id)
            ->assertJsonPath('meta.total', 1);
    }
}
