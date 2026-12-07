import type { Role } from './auth/roles.ts'

/** Interface strings of the admin app (Vietnamese only). */
export const text = {
  appName: 'VividHanzi Admin',
  loading: 'Đang tải…',
  unconfigured: 'Chưa cấu hình Supabase (VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY).',
  signInTitle: 'Đăng nhập quản trị',
  signInDescription: 'Dành cho giáo viên và quản trị viên VividHanzi.',
  signInGoogle: 'Đăng nhập với Google',
  emailLabel: 'Email',
  sendLink: 'Gửi link đăng nhập',
  linkSent: 'Đã gửi link đăng nhập. Hãy kiểm tra hộp thư của bạn.',
  error: 'Có lỗi xảy ra. Vui lòng thử lại.',
  loadError: 'Không tải được thông tin tài khoản. Kiểm tra kết nối mạng rồi thử lại.',
  retry: 'Thử lại',
  noAccess: 'Tài khoản này không có quyền truy cập trang quản trị.',
  signedInAs: (email: string) => `Đang đăng nhập: ${email}`,
  navDashboard: 'Tổng quan',
  navUsers: 'Người dùng',
  signOut: 'Đăng xuất',
  greeting: (email: string) => `Xin chào, ${email}`,
  notFound: 'Không tìm thấy trang.',
  backToDashboard: 'Về trang tổng quan',
  roleNames: { user: 'Người học', teacher: 'Giáo viên', admin: 'Quản trị' } satisfies Record<Role, string>,
}
