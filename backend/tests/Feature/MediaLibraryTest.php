<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\Product;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MediaLibraryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);
        Storage::fake('public');
        $this->withHeaders(['Referer' => 'http://127.0.0.1:5173/admin']);
    }

    private function actingAsRole(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);
        $this->actingAs($user = $user->fresh());

        return $user;
    }

    private function jpeg(int $width = 1200, int $height = 800): UploadedFile
    {
        $img = imagecreatetruecolor($width, $height);
        imagefill($img, 0, 0, imagecolorallocate($img, 40, 162, 162));
        ob_start();
        imagejpeg($img);

        return UploadedFile::fake()->createWithContent('Office Photo.JPG', ob_get_clean());
    }

    public function test_content_manager_can_upload_an_image_with_webp_variants(): void
    {
        $this->actingAsRole('content_manager');

        $res = $this->post('/api/v1/admin/media', ['file' => $this->jpeg()], ['Accept' => 'application/json'])->assertCreated();

        $media = Media::sole();
        $this->assertSame(1200, $media->width);
        $this->assertSame('image/jpeg', $media->mime_type);
        $this->assertNotSame('Office Photo.JPG', $media->filename);
        Storage::disk('public')->assertExists($media->path());
        $this->assertSame([480, 960], array_column($media->variants, 'width'));
        foreach ($media->variants as $variant) {
            Storage::disk('public')->assertExists($variant['path']);
        }
        $this->assertSame('Office Photo.JPG', $res->json('data.original_name'));
    }

    public function test_disguised_script_is_rejected(): void
    {
        $this->actingAsRole('content_manager');
        $evil = UploadedFile::fake()->createWithContent('photo.jpg', '<?php system($_GET["c"]); ?>');

        $this->post('/api/v1/admin/media', ['file' => $evil], ['Accept' => 'application/json'])->assertUnprocessable();
        $this->assertSame(0, Media::count());
        $this->assertSame([], Storage::disk('public')->allFiles());
    }

    public function test_svg_is_not_allowed(): void
    {
        $this->actingAsRole('content_manager');
        $svg = UploadedFile::fake()->createWithContent('logo.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

        $this->post('/api/v1/admin/media', ['file' => $svg], ['Accept' => 'application/json'])->assertUnprocessable();
    }

    public function test_media_in_use_cannot_be_deleted(): void
    {
        $this->actingAsRole('content_manager');
        $this->post('/api/v1/admin/media', ['file' => $this->jpeg()], ['Accept' => 'application/json'])->assertCreated();
        $media = Media::sole();
        Product::create(['name' => ['en' => 'ERP'], 'slug' => 'erp', 'image_id' => $media->id]);

        $this->deleteJson("/api/v1/admin/media/{$media->id}")->assertStatus(409)->assertJsonPath('usages.0.table', 'products');
        $this->assertModelExists($media);
    }

    public function test_unused_media_is_deleted_with_all_files(): void
    {
        $this->actingAsRole('content_manager');
        $this->post('/api/v1/admin/media', ['file' => $this->jpeg()], ['Accept' => 'application/json'])->assertCreated();
        $media = Media::sole();

        $this->deleteJson("/api/v1/admin/media/{$media->id}")->assertNoContent();

        $this->assertModelMissing($media);
        $this->assertSame([], Storage::disk('public')->allFiles());
        $this->assertDatabaseHas('activity_logs', ['action' => 'media_deleted']);
    }

    public function test_roles_without_media_permission_are_forbidden(): void
    {
        $this->actingAsRole('hr_manager');

        $this->post('/api/v1/admin/media', ['file' => $this->jpeg()], ['Accept' => 'application/json'])->assertForbidden();
        $this->getJson('/api/v1/admin/media')->assertForbidden();
    }
}
