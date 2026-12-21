<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\SiteSetting;
use App\Support\ActivityLogger;
use App\Support\ContentCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/** Prices behind the website's price calculator, and the tasks in the savings calculator. */
class CalculatorsController extends Controller
{
    public function show(): JsonResponse
    {
        Gate::authorize('products.manage');

        return response()->json(['data' => [
            'price' => $this->value('calculator.price') + ['enabled' => false, 'range_percent' => 10, 'items' => []],
            'savings' => $this->value('calculator.savings') + ['enabled' => false, 'hourly_cost' => 500, 'items' => []],
        ]]);
    }

    public function update(Request $request): JsonResponse
    {
        Gate::authorize('products.manage');
        $slugs = Rule::in(Product::pluck('slug')->all());
        $money = ['required', 'numeric', 'min:0', 'max:100000000'];
        $d = $request->validate([
            'price' => ['required', 'array'],
            'price.enabled' => ['required', 'boolean'],
            'price.range_percent' => ['required', 'integer', 'min:0', 'max:50'],
            'price.items' => ['present', 'array', 'max:30', 'required_if:price.enabled,true'],
            'price.items.*.product' => ['required', 'string', 'distinct', $slugs],
            'price.items.*.base' => $money,
            'price.items.*.period' => ['required', Rule::in(['once', 'month', 'year'])],
            'price.items.*.units' => ['present', 'array', 'max:6'],
            'price.items.*.units.*.label' => ['required', 'string', 'max:80'],
            'price.items.*.units.*.price' => $money,
            'price.items.*.units.*.included' => ['required', 'integer', 'min:0', 'max:100000'],
            'price.items.*.units.*.max' => ['required', 'integer', 'min:1', 'max:100000', 'gte:price.items.*.units.*.included'],
            'price.items.*.extras' => ['present', 'array', 'max:10'],
            'price.items.*.extras.*.label' => ['required', 'string', 'max:120'],
            'price.items.*.extras.*.price' => $money,
            'savings' => ['required', 'array'],
            'savings.enabled' => ['required', 'boolean'],
            'savings.hourly_cost' => $money,
            'savings.items' => ['present', 'array', 'max:12', 'required_if:savings.enabled,true'],
            'savings.items.*.label' => ['required', 'string', 'max:120'],
            'savings.items.*.product' => ['nullable', 'string', $slugs],
            'savings.items.*.hours' => ['required', 'numeric', 'min:0', 'max:1000'],
            'savings.items.*.percent' => ['required', 'integer', 'min:1', 'max:100'],
        ], [
            'price.items.required_if' => 'Add at least one product with a price before you switch the price calculator on.',
            'savings.items.required_if' => 'Add at least one task before you switch the savings calculator on.',
            'price.items.*.product.distinct' => 'Each product can be added only once.',
            'price.items.*.units.*.max.gte' => 'The maximum must not be smaller than the included number.',
        ], [
            'price.items.*.base' => 'starting price', 'price.items.*.units.*.label' => 'question', 'price.items.*.units.*.price' => 'price', 'price.items.*.extras.*.label' => 'extra name',
            'price.items.*.extras.*.price' => 'price', 'savings.items.*.label' => 'task', 'savings.items.*.hours' => 'hours', 'savings.items.*.percent' => 'time saved',
        ]);

        $d = $this->clean($d);
        foreach (['price', 'savings'] as $k) {
            $s = SiteSetting::firstOrNew(['key' => "calculator.{$k}"], ['group' => 'calculator', 'is_public' => false]);
            $s->value = $d[$k];
            $s->save();
        }
        ContentCache::flush();
        ActivityLogger::log('calculators_updated', null, 'Website calculators updated', ['price_enabled' => $d['price']['enabled'], 'savings_enabled' => $d['savings']['enabled']]);

        return $this->show();
    }

    /** @return array<string, mixed> */
    private function value(string $key): array
    {
        return (array) (SiteSetting::where('key', $key)->first()?->value ?? []);
    }

    /** Plain text only, and numbers stored as numbers. */
    private function clean(mixed $v): mixed
    {
        return match (true) {
            is_array($v) => array_map($this->clean(...), $v),
            is_string($v) => is_numeric($v) ? $v + 0 : trim(strip_tags($v)),
            default => $v,
        };
    }
}
