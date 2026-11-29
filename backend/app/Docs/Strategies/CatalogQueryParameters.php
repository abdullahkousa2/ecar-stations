<?php

namespace App\Docs\Strategies;

use App\Docs\EndpointCatalog;
use Knuckles\Camel\Extraction\ExtractedEndpointData;
use Knuckles\Scribe\Extracting\Strategies\Strategy;

/**
 * Optional list filters that controllers read with `$request->x` (no validation rule for Scribe to find).
 */
class CatalogQueryParameters extends Strategy
{
    public function __invoke(ExtractedEndpointData $endpointData, array $settings = []): ?array
    {
        $params = [];
        $uri = $endpointData->route?->uri() ?? $endpointData->uri;

        foreach ($endpointData->httpMethods as $method) {
            foreach (EndpointCatalog::QUERY["{$method} {$uri}"] ?? [] as $name => [$type, $description, $example]) {
                $params[$name] = [
                    'name' => $name,
                    'type' => $type,
                    'description' => $description,
                    'required' => false,
                    'example' => $example,
                ];
            }
        }

        return $params ?: null;
    }
}
