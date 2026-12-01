<?php

namespace Tests\Feature;

use Tests\TestCase;

class SecurityHeadersTest extends TestCase
{
    public function test_every_response_carries_the_security_headers(): void
    {
        $this->getJson('/api/v1/health')
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
            ->assertHeaderMissing('Content-Security-Policy'); // JSON, not a page

        $page = $this->get('/');
        $this->assertStringContainsString("frame-ancestors 'self'", (string) $page->headers->get('Content-Security-Policy'));
        $this->assertStringContainsString('https://www.payhere.lk', (string) $page->headers->get('Content-Security-Policy'));
    }
}
