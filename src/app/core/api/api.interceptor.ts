/* =============================================================================
 * HTTP 拦截器 —— 对应 02 v2.3 §3.2 / §4.6：
 *  1. 业务端点附加 Authorization: Bearer <accessToken>（内存 signal，绝不落盘）；
 *  2. 401 AUTH_TOKEN_EXPIRED → 单飞刷新（并发请求共享一次 refresh）→ 重放原请求；
 *     刷新失败 → 登出并跳登录页（带 returnUrl）；
 *  3. 错误归一化为 ApiError（五字段：status/code/message/fieldErrors/details/traceId）。
 * ============================================================================= */
import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, catchError, filter, finalize, first, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiClient } from './api-client.service';
import { ApiError, ApiErrorPayload } from './error-codes';

/** 内存 access token（02 §3.2：禁用 localStorage/sessionStorage 存任何令牌）。
 * TODO(api)【联调第 2 步】：登录成功后在 AppStore.login 的 live 分支调用
 * setAccessToken(res.accessToken) 注入；刷新由下方 401 单飞逻辑自动完成。 */
let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

/* 401 单飞刷新：subject 只发一次 refresh，等待者重放原请求。 */
const refreshing$ = new BehaviorSubject<Promise<string> | null>(null);

function doRefresh(api: ApiClient): Promise<string> {
  const inFlight = refreshing$.getValue();
  if (inFlight) return inFlight;
  const task = new Promise<string>((resolve, reject) => {
    api.refreshToken().subscribe({
      next: (r) => {
        accessToken = r.accessToken;
        resolve(r.accessToken);
      },
      error: (e) => reject(e),
    });
  }).finally(() => refreshing$.next(null)) as Promise<string>;
  refreshing$.next(task);
  return task;
}

/** 统一错误归一化：后端五字段契约 + 网络层降级文案。 */
export function normalizeHttpError(err: unknown): ApiError {
  if (err instanceof HttpErrorResponse) {
    const body = (err.error ?? {}) as ApiErrorPayload;
    return {
      status: err.status,
      code: body.code ?? (err.status === 0 ? 'NETWORK_UNAVAILABLE' : `HTTP_${err.status}`),
      message: body.message ?? DEFAULT_MESSAGES[err.status] ?? '请求失败，请稍后重试',
      fieldErrors: body.fieldErrors,
      details: body.details,
      traceId: body.traceId,
    };
  }
  // mock 层抛出的已经是 ApiError
  if ((err as ApiError)?.code) return err as ApiError;
  return { status: 0, code: 'UNKNOWN', message: '发生未知错误' };
}

const DEFAULT_MESSAGES: Record<number, string> = {
  0: '网络不可用，请检查连接',
  400: '请求参数有误',
  401: '登录状态已失效，请重新登录',
  403: '没有执行此操作的权限',
  404: '资源不存在或已被删除',
  409: '操作冲突，请刷新后重试',
  413: '文件超出大小限制',
  422: '提交内容未通过校验',
  429: '操作过于频繁，请稍后再试',
  500: '服务暂时不可用',
};

export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  const api = inject(ApiClient);
  const router = inject(Router);

  // 跳过：refresh / login / register 等匿名端点不做 Bearer、不做 401 重放
  const isAuthEndpoint = req.url.includes('/auth/');

  const authReq: HttpRequest<unknown> =
    !isAuthEndpoint && accessToken
      ? req.clone({ setHeaders: { Authorization: `Bearer ${accessToken}` } })
      : req;

  return next(authReq).pipe(
    catchError((err) => {
      const apiErr = normalizeHttpError(err);
      if (apiErr.status === 401 && !isAuthEndpoint) {
        return refreshing$.pipe(
          filter((t) => t === null),
          first(),
          switchMap(() => doRefresh(api)),
          switchMap((token) =>
            next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })),
          ),
          catchError((e2) => {
            setAccessToken(null);
            void router.navigateByUrl('/auth/login?reason=session-expired');
            return throwError(() => normalizeHttpError(e2));
          }),
        );
      }
      return throwError(() => apiErr);
    }),
    // 生产构建下不再输出细节日志；保留 traceId 供排障
    finalize(() => {
      if (!environment.production) {
        /* dev 日志可在此扩展 */
      }
    }),
  );
};
