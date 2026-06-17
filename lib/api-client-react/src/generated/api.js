import {
  useMutation,
  useQuery
} from "@tanstack/react-query";
import { customFetch } from "../custom-fetch";
const getHealthCheckUrl = () => {
  return `/api/healthz`;
};
const healthCheck = async (options) => {
  return customFetch(
    getHealthCheckUrl(),
    {
      ...options,
      method: "GET"
    }
  );
};
const getHealthCheckQueryKey = () => {
  return [
    `/api/healthz`
  ];
};
const getHealthCheckQueryOptions = (options) => {
  const { query: queryOptions, request: requestOptions } = options ?? {};
  const queryKey = queryOptions?.queryKey ?? getHealthCheckQueryKey();
  const queryFn = ({ signal }) => healthCheck({ signal, ...requestOptions });
  return { queryKey, queryFn, ...queryOptions };
};
function useHealthCheck(options) {
  const queryOptions = getHealthCheckQueryOptions(options);
  const query = useQuery(queryOptions);
  return { ...query, queryKey: queryOptions.queryKey };
}
const getListAnalysesUrl = () => {
  return `/api/analyses`;
};
const listAnalyses = async (options) => {
  return customFetch(
    getListAnalysesUrl(),
    {
      ...options,
      method: "GET"
    }
  );
};
const getListAnalysesQueryKey = () => {
  return [
    `/api/analyses`
  ];
};
const getListAnalysesQueryOptions = (options) => {
  const { query: queryOptions, request: requestOptions } = options ?? {};
  const queryKey = queryOptions?.queryKey ?? getListAnalysesQueryKey();
  const queryFn = ({ signal }) => listAnalyses({ signal, ...requestOptions });
  return { queryKey, queryFn, ...queryOptions };
};
function useListAnalyses(options) {
  const queryOptions = getListAnalysesQueryOptions(options);
  const query = useQuery(queryOptions);
  return { ...query, queryKey: queryOptions.queryKey };
}
const getCreateAnalysisUrl = () => {
  return `/api/analyses`;
};
const createAnalysis = async (analysisInput, options) => {
  return customFetch(
    getCreateAnalysisUrl(),
    {
      ...options,
      method: "POST",
      headers: { "Content-Type": "application/json", ...options?.headers },
      body: JSON.stringify(
        analysisInput
      )
    }
  );
};
const getCreateAnalysisMutationOptions = (options) => {
  const mutationKey = ["createAnalysis"];
  const { mutation: mutationOptions, request: requestOptions } = options ? options.mutation && "mutationKey" in options.mutation && options.mutation.mutationKey ? options : { ...options, mutation: { ...options.mutation, mutationKey } } : { mutation: { mutationKey }, request: void 0 };
  const mutationFn = (props) => {
    const { data } = props ?? {};
    return createAnalysis(data, requestOptions);
  };
  return { mutationFn, ...mutationOptions };
};
const useCreateAnalysis = (options) => {
  return useMutation(getCreateAnalysisMutationOptions(options));
};
const getGetAnalysisUrl = (id) => {
  return `/api/analyses/${id}`;
};
const getAnalysis = async (id, options) => {
  return customFetch(
    getGetAnalysisUrl(id),
    {
      ...options,
      method: "GET"
    }
  );
};
const getGetAnalysisQueryKey = (id) => {
  return [
    `/api/analyses/${id}`
  ];
};
const getGetAnalysisQueryOptions = (id, options) => {
  const { query: queryOptions, request: requestOptions } = options ?? {};
  const queryKey = queryOptions?.queryKey ?? getGetAnalysisQueryKey(id);
  const queryFn = ({ signal }) => getAnalysis(id, { signal, ...requestOptions });
  return { queryKey, queryFn, enabled: !!id, ...queryOptions };
};
function useGetAnalysis(id, options) {
  const queryOptions = getGetAnalysisQueryOptions(id, options);
  const query = useQuery(queryOptions);
  return { ...query, queryKey: queryOptions.queryKey };
}
const getDeleteAnalysisUrl = (id) => {
  return `/api/analyses/${id}`;
};
const deleteAnalysis = async (id, options) => {
  return customFetch(
    getDeleteAnalysisUrl(id),
    {
      ...options,
      method: "DELETE"
    }
  );
};
const getDeleteAnalysisMutationOptions = (options) => {
  const mutationKey = ["deleteAnalysis"];
  const { mutation: mutationOptions, request: requestOptions } = options ? options.mutation && "mutationKey" in options.mutation && options.mutation.mutationKey ? options : { ...options, mutation: { ...options.mutation, mutationKey } } : { mutation: { mutationKey }, request: void 0 };
  const mutationFn = (props) => {
    const { id } = props ?? {};
    return deleteAnalysis(id, requestOptions);
  };
  return { mutationFn, ...mutationOptions };
};
const useDeleteAnalysis = (options) => {
  return useMutation(getDeleteAnalysisMutationOptions(options));
};
const getGetAnalysisStatusUrl = (id) => {
  return `/api/analyses/${id}/status`;
};
const getAnalysisStatus = async (id, options) => {
  return customFetch(
    getGetAnalysisStatusUrl(id),
    {
      ...options,
      method: "GET"
    }
  );
};
const getGetAnalysisStatusQueryKey = (id) => {
  return [
    `/api/analyses/${id}/status`
  ];
};
const getGetAnalysisStatusQueryOptions = (id, options) => {
  const { query: queryOptions, request: requestOptions } = options ?? {};
  const queryKey = queryOptions?.queryKey ?? getGetAnalysisStatusQueryKey(id);
  const queryFn = ({ signal }) => getAnalysisStatus(id, { signal, ...requestOptions });
  return { queryKey, queryFn, enabled: !!id, ...queryOptions };
};
function useGetAnalysisStatus(id, options) {
  const queryOptions = getGetAnalysisStatusQueryOptions(id, options);
  const query = useQuery(queryOptions);
  return { ...query, queryKey: queryOptions.queryKey };
}
const getGetAnalysisStatsUrl = () => {
  return `/api/analyses/stats`;
};
const getAnalysisStats = async (options) => {
  return customFetch(
    getGetAnalysisStatsUrl(),
    {
      ...options,
      method: "GET"
    }
  );
};
const getGetAnalysisStatsQueryKey = () => {
  return [
    `/api/analyses/stats`
  ];
};
const getGetAnalysisStatsQueryOptions = (options) => {
  const { query: queryOptions, request: requestOptions } = options ?? {};
  const queryKey = queryOptions?.queryKey ?? getGetAnalysisStatsQueryKey();
  const queryFn = ({ signal }) => getAnalysisStats({ signal, ...requestOptions });
  return { queryKey, queryFn, ...queryOptions };
};
function useGetAnalysisStats(options) {
  const queryOptions = getGetAnalysisStatsQueryOptions(options);
  const query = useQuery(queryOptions);
  return { ...query, queryKey: queryOptions.queryKey };
}
export {
  createAnalysis,
  deleteAnalysis,
  getAnalysis,
  getAnalysisStats,
  getAnalysisStatus,
  getCreateAnalysisMutationOptions,
  getCreateAnalysisUrl,
  getDeleteAnalysisMutationOptions,
  getDeleteAnalysisUrl,
  getGetAnalysisQueryKey,
  getGetAnalysisQueryOptions,
  getGetAnalysisStatsQueryKey,
  getGetAnalysisStatsQueryOptions,
  getGetAnalysisStatsUrl,
  getGetAnalysisStatusQueryKey,
  getGetAnalysisStatusQueryOptions,
  getGetAnalysisStatusUrl,
  getGetAnalysisUrl,
  getHealthCheckQueryKey,
  getHealthCheckQueryOptions,
  getHealthCheckUrl,
  getListAnalysesQueryKey,
  getListAnalysesQueryOptions,
  getListAnalysesUrl,
  healthCheck,
  listAnalyses,
  useCreateAnalysis,
  useDeleteAnalysis,
  useGetAnalysis,
  useGetAnalysisStats,
  useGetAnalysisStatus,
  useHealthCheck,
  useListAnalyses
};
