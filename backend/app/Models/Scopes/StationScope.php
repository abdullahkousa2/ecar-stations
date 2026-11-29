<?php

namespace App\Models\Scopes;

use App\Models\Station;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;

class StationScope implements Scope
{
    public function apply(Builder $builder, Model $model): void
    {
        $stationId = auth()->user()?->station_id;

        if (! $stationId) {
            return;
        }

        $column = $model instanceof Station ? 'id' : 'station_id';

        $builder->where($model->qualifyColumn($column), $stationId);
    }
}
