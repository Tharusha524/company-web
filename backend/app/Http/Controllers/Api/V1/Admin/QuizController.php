<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\SiteSetting;
use App\Support\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/** "Which product fits me?" questions. Each answer points to one or more products. */
class QuizController extends Controller
{
    public function show(): JsonResponse
    {
        Gate::authorize('products.manage');
        $value = SiteSetting::where('key', 'quiz.questions')->first()?->value;

        return response()->json(['data' => $value['en'] ?? []]);
    }

    public function update(Request $request): JsonResponse
    {
        Gate::authorize('products.manage');
        $slugs = Product::pluck('slug')->all();

        $data = $request->validate([
            'questions' => ['present', 'array', 'max:8'],
            'questions.*.question' => ['required', 'string', 'max:150'],
            'questions.*.answers' => ['required', 'array', 'min:2', 'max:6'],
            'questions.*.answers.*.label' => ['required', 'string', 'max:100'],
            'questions.*.answers.*.products' => ['required', 'array', 'min:1'],
            'questions.*.answers.*.products.*' => ['string', Rule::in($slugs)],
        ], [
            'questions.*.answers.*.products.required' => 'Choose at least one product for every answer.',
        ]);

        $clean = array_map(fn ($q) => [
            'question' => strip_tags($q['question']),
            'answers' => array_map(fn ($a) => ['label' => strip_tags($a['label']), 'products' => array_values(array_unique($a['products']))], $q['answers']),
        ], $data['questions']);

        $setting = SiteSetting::firstOrNew(['key' => 'quiz.questions'], ['group' => 'quiz', 'is_public' => true]);
        $setting->value = [...((array) $setting->value), 'en' => $clean];
        $setting->save();
        ActivityLogger::log('quiz_updated', null, 'Product finder questions updated', ['questions' => count($clean)]);

        return $this->show();
    }
}
