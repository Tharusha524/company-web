<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\ContactEnquiry;
use App\Models\Industry;
use App\Models\JobApplication;
use App\Models\JobPosition;
use App\Models\Post;
use App\Models\Product;
use App\Models\Project;
use App\Models\QuoteRequest;
use App\Models\Service;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Gate;

/** Real numbers from the database only — never demo metrics. Each block respects permissions. */
class DashboardController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        Gate::authorize('dashboard.view');
        $user = $request->user();
        $days = (int) ($request->validate(['days' => ['nullable', 'integer', 'in:7,30,90']])['days'] ?? 30);

        $data = ['inbox' => [], 'content' => [], 'chart' => null, 'recent' => [], 'activity' => []];

        if ($user->can('enquiries.view')) {
            $data['inbox']['enquiries'] = ContactEnquiry::where('status', 'new')->count();
            $data['inbox']['quotes'] = QuoteRequest::where('status', 'new')->count();
        }
        if ($user->can('applications.view')) {
            $data['inbox']['applications'] = JobApplication::where('status', 'new')->count();
        }

        $content = [
            'products' => [Product::class, 'products.manage'],
            'services' => [Service::class, 'services.manage'],
            'industries' => [Industry::class, 'industries.manage'],
            'projects' => [Project::class, 'projects.manage'],
            'posts' => [Post::class, 'posts.manage'],
            'jobs' => [JobPosition::class, 'careers.manage'],
        ];
        foreach ($content as $key => [$model, $permission]) {
            if ($user->can($permission)) {
                $data['content'][$key] = [
                    'published' => $model::published()->count(),
                    'drafts' => $model::where('status', 'draft')->count(),
                ];
            }
        }

        // Daily submissions for the chart (non-spam), only for what the user may see.
        $sources = array_filter([
            'enquiries' => $user->can('enquiries.view') ? ContactEnquiry::class : null,
            'quotes' => $user->can('enquiries.view') ? QuoteRequest::class : null,
            'applications' => $user->can('applications.view') ? JobApplication::class : null,
        ]);
        if ($sources) {
            $from = Carbon::today()->subDays($days - 1);
            $series = [];
            foreach ($sources as $key => $model) {
                $series[$key] = $model::where('is_spam', false)->where('created_at', '>=', $from)
                    ->selectRaw('DATE(created_at) as day, COUNT(*) as total')->groupBy('day')->pluck('total', 'day');
            }
            $data['chart'] = collect(range(0, $days - 1))->map(function ($i) use ($from, $series) {
                $day = $from->copy()->addDays($i)->toDateString();
                $point = ['date' => $day];
                foreach ($series as $key => $values) {
                    $point[$key] = (int) ($values[$day] ?? 0);
                }

                return $point;
            })->all();

            foreach ($sources as $key => $model) {
                foreach ($model::where('is_spam', false)->latest()->limit(5)->get(['id', 'name', 'status', 'created_at']) as $item) {
                    $data['recent'][] = ['type' => $key, 'id' => $item->id, 'name' => $item->name, 'status' => $item->status, 'created_at' => $item->created_at?->toIso8601String()];
                }
            }
            usort($data['recent'], fn ($a, $b) => strcmp($b['created_at'], $a['created_at']));
            $data['recent'] = array_slice($data['recent'], 0, 8);
        }

        if ($user->can('activity.view')) {
            $data['activity'] = ActivityLog::with('user:id,name')->latest('created_at')->limit(8)->get()
                ->map(fn ($l) => ['action' => $l->action, 'description' => $l->description, 'user' => $l->user?->name, 'created_at' => $l->created_at?->toIso8601String()]);
        }

        return response()->json(['data' => $data]);
    }

    /** Active admins for "assign to" dropdowns. */
    public function userOptions(): JsonResponse
    {
        Gate::authorize('dashboard.view');

        return response()->json(['data' => User::where('is_active', true)->orderBy('name')->get(['id', 'name'])]);
    }
}
