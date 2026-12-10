import client from './client';
import type { ProductCategory } from '../types';

export const productCategoryApi = {
  list: () =>
    client.get<{ data: ProductCategory[] }>('/v1/product-categories'),

  create: (data: { name: string; color?: string | null; sortOrder?: number }) =>
    client.post<ProductCategory>('/v1/product-categories', data),

  update: (
    uuid: string,
    data: { name?: string; color?: string | null; sortOrder?: number },
  ) =>
    client.patch<ProductCategory>(`/v1/product-categories/${uuid}`, data),

  delete: (uuid: string) =>
    client.delete(`/v1/product-categories/${uuid}`),
};
