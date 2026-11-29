<?php

namespace App\Docs\Strategies;

use App\Docs\EndpointCatalog;
use App\Docs\FieldCatalog;
use Knuckles\Camel\Extraction\ExtractedEndpointData;
use Knuckles\Scribe\Extracting\Strategies\Strategy;

/**
 * Adds descriptions and realistic examples (App\Docs\FieldCatalog) to the body or query
 * parameters Scribe already found in the validation rules. Settings: ['stage' => 'body'|'query'].
 */
class CatalogFields extends Strategy
{
    public function __invoke(ExtractedEndpointData $endpointData, array $settings = []): ?array
    {
        $existing = ($settings['stage'] ?? 'body') === 'query' ? $endpointData->queryParameters : $endpointData->bodyParameters;
        $uri = $endpointData->route?->uri() ?? $endpointData->uri;
        $method = $endpointData->httpMethods[0] ?? 'GET';
        $params = [];

        $documentedFilters = EndpointCatalog::QUERY["{$method} {$uri}"] ?? [];

        foreach ($existing as $name => $param) {
            $param = is_array($param) ? $param : $param->toArray();

            // Filters written in the endpoint catalog (e.g. station search) are already complete.
            if (isset($documentedFilters[$name]) || ! ($entry = FieldCatalog::lookup($method, $uri, $name))) {
                continue;
            }

            [$description, $example] = $entry;

            // Keep Scribe's rule summary ("Must not be greater than 255 characters.") after ours.
            $ruleText = trim($param['description'] ?? '');

            $params[$name] = [
                ...$param,
                'description' => trim($description.' '.$ruleText),
                'example' => $example,
            ];
        }

        return $params ?: null;
    }
}
