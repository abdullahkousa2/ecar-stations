import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { errorMessage, fieldErrors } from './api'

/**
 * useMutation + the app's conventions:
 *  - success toast (string or fn(result, vars)),
 *  - error toast with the API's message; validation errors are exposed as `errors` for the form,
 *  - listed query keys are invalidated so lists refresh by themselves.
 */
export function useApiMutation({ mutationFn, invalidate = [], success, onSuccess, errorToast = true }) {
  const queryClient = useQueryClient()
  const [errors, setErrors] = useState({})

  const mutation = useMutation({
    mutationFn,
    onMutate: () => setErrors({}),
    onSuccess: async (result, vars) => {
      await Promise.all(invalidate.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
      const message = typeof success === 'function' ? success(result, vars) : success
      if (message) toast.success(message)
      onSuccess?.(result, vars)
    },
    onError: (error) => {
      const fields = fieldErrors(error)
      setErrors(fields)
      if (errorToast && !Object.keys(fields).length) toast.error(errorMessage(error))
      else if (errorToast) toast.error('Please check the highlighted fields.')
    },
  })

  return { ...mutation, errors, setErrors }
}
