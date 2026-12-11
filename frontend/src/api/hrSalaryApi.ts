import api from './axios';

export type Employee = {
  id: number; employee_no: string; first_name: string; last_name?: string | null; full_name?: string;
  email?: string | null; phone?: string | null; department: string; designation: string;
  photo_url?: string | null; employment_status: 'ACTIVE' | 'INACTIVE'; salary_frequency: 'MONTHLY' | 'YEARLY' | 'DAILY'; current_salary: number | string;
  joined_on?: string | null; salary_effective_from?: string | null; previous_salary?: number | string | null; last_increment_date?: string | null;
  has_salary_increments?: boolean;
  increments?: Increment[];
};
export type Increment = {
  id: number; effective_date: string; previous_salary: number | string; increment_percentage: number | string;
  increment_amount: number | string; revised_salary: number | string; salary_frequency: string; reason: string;
  UpdatedBy?: { first_name?: string; last_name?: string } | null; created_at?: string;
};
export type SalaryRow = {
  id: number | null; employee_id: number; employee_no: string; employee_name: string; department: string;
  designation: string; salary_month: string; working_days: number | string; present_days: number | string;
  half_days: number | string; paid_leave_days: number | string; unpaid_leave_days: number | string; absent_days: number | string;
  overtime_amount: number | string; gross_earnings: number | string; deductions: number | string; net_salary: number | string;
  status: string; monthly_salary_rate: number | string;
};
export type Attendance = {
  id: number; employee_id: number; attendance_date: string; status: string; approval_status: string;
  overtime_amount: number | string; deduction_amount: number | string; remarks?: string | null;
};

export const getEmployees = (params: Record<string, string> = {}) => api.get('/hr/employees', { params });
export const createEmployee = (payload: Record<string, unknown>) => api.post('/hr/employees', payload);
export const updateEmployee = (id: number | string, payload: Record<string, unknown>) => api.patch(`/hr/employees/${id}`, payload);
export const uploadEmployeePhoto = (file: File) => api.post('/hr/employees/upload-photo', file, { headers: { 'Content-Type': file.type } });
export const getEmployee = (id: number | string) => api.get(`/hr/employees/${id}`);
export const createIncrement = (id: number | string, payload: Record<string, unknown>) => api.post(`/hr/employees/${id}/increments`, payload);
export const updateIncrement = (id: number | string, incrementId: number, payload: Record<string, unknown>) => api.patch(`/hr/employees/${id}/increments/${incrementId}`, payload);
export const deleteIncrement = (id: number | string, incrementId: number) => api.delete(`/hr/employees/${id}/increments/${incrementId}`);
export const getSalaries = (params: Record<string, string | number>) => api.get('/hr/salaries', { params });
export const accrueSalaries = (month: string, working_days: number) => api.post('/hr/salaries/accrue', { month, working_days });
export const exportSalaries = (params: Record<string, string | number>) => api.get('/hr/salaries/export', { params, responseType: 'blob' });
export const updateSalaryStatus = (id: number, status: string) => api.patch(`/hr/salaries/${id}/status`, { status });
export const getAttendance = (params: Record<string, string>) => api.get('/hr/attendance', { params });
export const createAttendance = (payload: Record<string, unknown>) => api.post('/hr/attendance', payload);
export const updateAttendance = (id: number, payload: Record<string, unknown>) => api.patch(`/hr/attendance/${id}`, payload);
export const deleteAttendance = (id: number) => api.delete(`/hr/attendance/${id}`);
