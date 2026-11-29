<?php

namespace App\Docs\Strategies;

use App\Docs\EndpointCatalog;
use Knuckles\Camel\Extraction\ExtractedEndpointData;
use Knuckles\Scribe\Extracting\Strategies\Strategy;

/**
 * Group, title, description and auth flag for each endpoint, from App\Docs\EndpointCatalog.
 * The required permission is read from the route's `permission:` middleware.
 */
class CatalogMetadata extends Strategy
{
    public function __invoke(ExtractedEndpointData $endpointData, array $settings = []): ?array
    {
        $entry = null;
        $uri = $endpointData->route?->uri() ?? $endpointData->uri; // Scribe rewrites {user} to {user_id}; match the real route

        foreach ($endpointData->httpMethods as $method) {
            $entry ??= EndpointCatalog::ENDPOINTS["{$method} {$uri}"] ?? null;
        }

        if (! $entry) {
            return null;
        }

        [$group, $title, $description, $authenticated] = $entry;

        $permissions = collect($endpointData->route?->gatherMiddleware() ?? [])
            ->filter(fn ($m) => is_string($m) && str_starts_with($m, 'permission:'))
            ->map(fn ($m) => '`'.substr($m, strlen('permission:')).'`');

        if ($permissions->isNotEmpty()) {
            $description = trim($description."\n\n**Requires permission:** ".$permissions->implode(', '));
        }

        return [
            'groupName' => $group,
            'groupDescription' => EndpointCatalog::GROUPS[$group] ?? '',
            'title' => $title,
            'description' => $description,
            'authenticated' => $authenticated,
        ];
    }
}
