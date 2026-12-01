<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Admin\ContentTypes;
use App\Http\Controllers\Controller;
use App\Models\Page;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Everything waiting for approval, for people who can publish. */
class ApprovalsController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user->can('content.publish')) {
            return response()->json(['data' => []]);
        }

        $items = collect();
        foreach (ContentTypes::all() as $key => $ct) {
            if (! $user->can($ct->permission)) {
                continue;
            }
            $ct->model::where('status', 'review')->latest('updated_at')->limit(50)->get()
                ->each(fn ($m) => $items->push([
                    'type' => $key, 'type_label' => $ct->label, 'id' => $m->id,
                    'title' => (string) $m->getTranslation($ct->titleField, 'en', true),
                    'by' => $m->updated_by, 'updated_at' => $m->updated_at?->toIso8601String(),
                    'edit_url' => "/admin/content/{$key}/{$m->id}",
                ]));
        }
        if ($user->can('pages.manage')) {
            Page::where('status', 'review')->latest('updated_at')->get()->each(fn (Page $p) => $items->push([
                'type' => 'pages', 'type_label' => 'Pages', 'id' => $p->id, 'title' => (string) $p->getTranslation('title', 'en', true),
                'by' => null, 'updated_at' => $p->updated_at?->toIso8601String(), 'edit_url' => "/admin/pages/{$p->id}",
            ]));
        }

        $names = User::whereIn('id', $items->pluck('by')->filter()->unique())->pluck('name', 'id');
        $items = $items->map(fn ($i) => [...$i, 'by' => $i['by'] ? ($names[$i['by']] ?? null) : null]);

        return response()->json(['data' => $items->sortByDesc('updated_at')->values()]);
    }
}
