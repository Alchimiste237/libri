<?php

namespace Database\Factories;

use App\Models\Book;
use App\Models\Category;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Book>
 */
class BookFactory extends Factory
{
    protected $model = Book::class;

    public function definition(): array
    {
        $title = fake()->unique()->sentence(3);

        return [
            'author_id' => User::factory()->author(),
            'category_id' => Category::factory(),
            'title' => $title,
            'slug' => Str::slug($title).'-'.fake()->unique()->numberBetween(1000, 9999),
            'description' => fake()->paragraph(),
            'language' => 'en',
            'status' => Book::STATUS_PUBLISHED,
            'copyright_declared' => true,
            'preview_chapters' => 1,
            'published_at' => now(),
            'published_on' => now()->toDateString(),
        ];
    }

    public function pending(): static
    {
        return $this->state(fn () => [
            'status' => Book::STATUS_PENDING,
            'published_at' => null,
            'submitted_at' => now(),
        ]);
    }

    public function draft(): static
    {
        return $this->state(fn () => [
            'status' => Book::STATUS_DRAFT,
            'published_at' => null,
        ]);
    }
}
