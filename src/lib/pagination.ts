import type { PageMetaDTO } from "@/lib/types";

export const DEFAULT_PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 250;

type Options = {
  defaultPageSize?: number;
  maxPageSize?: number;
};

export type PaginationParams = {
  page: number;
  pageSize: number;
  skip: number;
  /** El cliente pidió paginación explícita (`?page=` o `?pageSize=`). */
  paginated: boolean;
};

export function parsePagination(
  params: URLSearchParams,
  options: Options = {},
): PaginationParams {
  const defaultPageSize = options.defaultPageSize ?? DEFAULT_PAGE_SIZE;
  const maxPageSize = options.maxPageSize ?? MAX_PAGE_SIZE;

  const requestedPage = Number(params.get("page"));
  const requestedSize = Number(params.get("pageSize"));

  const page = Number.isFinite(requestedPage)
    ? Math.max(1, Math.trunc(requestedPage))
    : 1;
  const pageSize = Number.isFinite(requestedSize) && requestedSize > 0
    ? Math.min(maxPageSize, Math.max(1, Math.trunc(requestedSize)))
    : defaultPageSize;

  return {
    page,
    pageSize,
    skip: (page - 1) * pageSize,
    paginated: params.has("page") || params.has("pageSize"),
  };
}

export function pageMeta(
  total: number,
  page: number,
  pageSize: number,
): PageMetaDTO {
  return {
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}
