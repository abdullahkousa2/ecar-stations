<?php

namespace App\Docs\Strategies;

use App\Docs\EndpointCatalog;
use Knuckles\Camel\Extraction\ExtractedEndpointData;
use Knuckles\Scribe\Extracting\Strategies\Strategy;

/**
 * Replaces Scribe's random URL examples with ids that exist and belong to the demo driver,
 * so the example responses in the docs are real data.
 */
class CatalogUrlParameters extends Strategy
{
    public function __invoke(ExtractedEndpointData $endpointData, array $settings = []): ?array
    {
        if (! $endpointData->route) {
            return null;
        }

        // Scribe renames parameters ({charging_session} → {id}) but keeps their order.
        $scribeNames = array_keys($endpointData->urlParameters);
        $params = [];

        foreach ($endpointData->route->parameterNames() as $i => $original) {
            $example = EndpointCatalog::urlExample($endpointData->route->uri(), $original);
            $name = $scribeNames[$i] ?? $original;

            if ($example !== null && isset($endpointData->urlParameters[$name])) {
                $existing = $endpointData->urlParameters[$name];
                $params[$name] = [...(is_array($existing) ? $existing : $existing->toArray()), 'example' => $example];
            }
        }

        return $params ?: null;
    }
}
