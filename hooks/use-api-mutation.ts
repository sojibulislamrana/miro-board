import { useMutation } from "convex/react";
import type {
  FunctionArgs,
  FunctionReference,
  FunctionReturnType,
} from "convex/server";
import { useState } from "react";

export const useApiMutation = <Mutation extends FunctionReference<"mutation">>(
  mutationFunction: Mutation,
) => {
  const [pending, setPending] = useState(false);
  const apiMutation = useMutation(mutationFunction);

  const mutate = (payload: FunctionArgs<Mutation>) => {
    setPending(true);
    return apiMutation(payload).finally(() => setPending(false)) as Promise<
      FunctionReturnType<Mutation>
    >;
  };

  return {
    mutate,
    pending,
  };
};
