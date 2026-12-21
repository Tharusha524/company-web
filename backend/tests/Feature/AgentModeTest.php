<?php

namespace Tests\Feature;

use App\Models\SiteSetting;
use App\Services\Ai\AiClient;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Agent mode: the 3D voice agent page for visitors (same assistant, answers read aloud). */
class AgentModeTest extends TestCase
{
    use RefreshDatabase;

    private string $shell;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        $this->shell = tempnam(sys_get_temp_dir(), 'spa');
        file_put_contents($this->shell, "<!doctype html><html><head>\n<!--seo-->\n<title>DIO Solutions</title></head><body><div id=\"root\"></div></body></html>");
        config(['app.spa_shell' => $this->shell, 'app.url' => 'https://dio.lk']);
    }

    protected function tearDown(): void
    {
        @unlink($this->shell);
        parent::tearDown();
    }

    /** @return object{calls: array<int, array{system: string}>} */
    private function fakeAi(): object
    {
        $fake = new class extends AiClient
        {
            public array $calls = [];

            public function __construct() {}

            public function isConfigured(): bool
            {
                return true;
            }

            public function complete(string $system, array $messages, int $maxTokens = 1024, string $effort = 'low'): ?string
            {
                $this->calls[] = compact('system', 'messages');

                return 'We build ERP and POS systems.';
            }
        };
        $this->app->instance(AiClient::class, $fake);

        return $fake;
    }

    public function test_the_page_exists_may_use_the_microphone_and_is_in_the_sitemap(): void
    {
        $page = $this->get('/agent')->assertOk();
        $this->assertStringContainsString('<title>Agent mode — talk to our AI agent — DIO Solutions</title>', $page->getContent());
        // Only this website may ask for the microphone; camera and location stay blocked.
        $policy = (string) $page->headers->get('Permissions-Policy');
        $this->assertStringContainsString('microphone=(self)', $policy);
        $this->assertStringContainsString('camera=()', $policy);
        $this->assertStringContainsString('geolocation=()', $policy);

        $this->assertStringContainsString('<loc>https://dio.lk/agent</loc>', $this->get('/sitemap.xml')->getContent());
        $this->assertTrue($this->getJson('/api/v1/settings')->assertOk()->json('data')['menus.auto_agent']);
    }

    public function test_spoken_answers_are_asked_to_be_short_and_without_addresses(): void
    {
        $ai = $this->fakeAi();
        $ask = fn (array $extra) => $this->postJson('/api/v1/assistant', ['messages' => [['role' => 'user', 'content' => 'What do you sell?']], ...$extra]);

        $ask(['voice' => true])->assertOk()->assertJsonPath('data.mode', 'ai')->assertJsonPath('data.reply', 'We build ERP and POS systems.');
        $this->assertStringContainsString('read aloud', $ai->calls[0]['system']);

        // The normal chat bubble is unchanged.
        $ask([])->assertOk();
        $this->assertStringNotContainsString('read aloud', $ai->calls[1]['system']);

        $ask(['voice' => 'loud'])->assertUnprocessable();
    }

    public function test_switching_the_assistant_off_removes_the_agent_from_the_sitemap(): void
    {
        SiteSetting::where('key', 'assistant.enabled')->first()->update(['value' => false]);
        $this->assertStringNotContainsString('/agent</loc>', $this->get('/sitemap.xml')->getContent());
        $this->postJson('/api/v1/assistant', ['messages' => [['role' => 'user', 'content' => 'Hello']], 'voice' => true])->assertNotFound();
    }
}
