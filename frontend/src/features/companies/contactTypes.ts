export type ContactStatusFilter = "ACTIVE" | "INACTIVE" | "ALL";

/** Bản ghi người liên hệ trả về từ /companies/me/contacts */
export interface CompanyContact {
  id: string;
  companyId: string;
  userId: string | null;
  fullName: string;
  email: string;
  phone: string | null;
  position: string | null;
  isPrimary: boolean;
  isActive: boolean;
  hasAccount: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface QueryCompanyContactsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: ContactStatusFilter;
}

export interface CompanyContactsResponse {
  items: CompanyContact[];
  primaryContactId: string | null;
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CreateCompanyContactPayload {
  fullName: string;
  email: string;
  phone?: string | null;
  position?: string | null;
  isPrimary?: boolean;
}

export type UpdateCompanyContactPayload = Partial<CreateCompanyContactPayload>;
