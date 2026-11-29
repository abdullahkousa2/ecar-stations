<?php

if (! function_exists('successResponse')) {
    function successResponse(string $message = 'Operation completed successfully', mixed $data = [], int $statusCode = 200)
    {
        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $data,
        ], $statusCode);
    }
}

if (! function_exists('errorResponse')) {
    function errorResponse(string $message = 'Something went wrong', mixed $errors = [], int $statusCode = 400)
    {
        return response()->json([
            'success' => false,
            'message' => $message,
            'errors' => $errors,
        ], $statusCode);
    }
}
