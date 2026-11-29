<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Menu;
use App\Models\MenuItem;
use App\Support\ActivityLogger;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/** Navigation menus (header, footer, legal). Links must be site paths or http(s) URLs. */
class MenusController extends Controller
{
    public function index(): JsonResponse
    {
        Gate::authorize('menus.manage');

        return response()->json(['data' => Menu::with('items.children')->orderBy('id')->get()->map(fn (Menu $m) => [
            'location' => $m->location,
            'name' => $m->name,
            'items' => $m->items->map(fn (MenuItem $i) => $this->presentItem($i))->values(),
        ])]);
    }

    public function update(Request $request, string $location): JsonResponse
    {
        Gate::authorize('menus.manage');
        $menu = Menu::where('location', $location)->firstOrFail();

        $safeUrl = function (string $attribute, mixed $value, Closure $fail) {
            $ok = is_string($value) && ((str_starts_with($value, '/') && ! str_starts_with($value, '//')) || preg_match('~^https?://[^\s]+$~i', $value));
            if (! $ok) {
                $fail('Links must start with / (a page on this website) or https://');
            }
        };

        $data = $request->validate([
            'items' => ['present', 'array', 'max:15'],
            'items.*.label' => ['required', 'string', 'max:60'],
            'items.*.url' => ['required', 'string', 'max:500', $safeUrl],
            'items.*.open_in_new_tab' => ['boolean'],
            'items.*.is_visible' => ['boolean'],
            'items.*.children' => ['nullable', 'array', 'max:12'],
            'items.*.children.*.label' => ['required', 'string', 'max:60'],
            'items.*.children.*.url' => ['required', 'string', 'max:500', $safeUrl],
            'items.*.children.*.open_in_new_tab' => ['boolean'],
            'items.*.children.*.is_visible' => ['boolean'],
        ]);

        DB::transaction(function () use ($menu, $data) {
            $menu->allItems()->delete();
            foreach ($data['items'] as $i => $item) {
                $parent = $this->createItem($menu, $item, $i, null);
                foreach ($item['children'] ?? [] as $j => $child) {
                    $this->createItem($menu, $child, $j, $parent->id);
                }
            }
            $menu->touch();
        });

        ActivityLogger::log('menu_updated', $menu, "Menu “{$menu->name}” updated");

        $menu->load('items.children');

        return response()->json(['data' => ['location' => $menu->location, 'name' => $menu->name, 'items' => $menu->items->map(fn ($i) => $this->presentItem($i))->values()]]);
    }

    /** @param array<string, mixed> $item */
    private function createItem(Menu $menu, array $item, int $order, ?int $parentId): MenuItem
    {
        return $menu->allItems()->create([
            'parent_id' => $parentId,
            'label' => ['en' => strip_tags($item['label'])],
            'url' => $item['url'],
            'open_in_new_tab' => (bool) ($item['open_in_new_tab'] ?? false),
            'is_visible' => (bool) ($item['is_visible'] ?? true),
            'sort_order' => $order + 1,
        ]);
    }

    /** @return array<string, mixed> */
    private function presentItem(MenuItem $item): array
    {
        return [
            'label' => $item->getTranslation('label', 'en'),
            'url' => $item->url,
            'open_in_new_tab' => $item->open_in_new_tab,
            'is_visible' => $item->is_visible,
            'children' => $item->relationLoaded('children') ? $item->children->map(fn ($c) => $this->presentItem($c))->values() : [],
        ];
    }
}
