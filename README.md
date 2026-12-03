# ScrinalisPc

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.0.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.


src/environments/environment.ts —— 唯一开关：
useMock: false
apiBaseUrl: 'https://你的后端域名/api/v1'
接通鉴权（唯一需要写少量代码的地方）：core/api/api.interceptor.ts 里的 accessToken 现在是空的，登录成功后要存进去。在 AppStore.login() 的 live 分支补一行 setAccessToken(res.accessToken)（setAccessToken 已从 interceptor 导出）。
联调时按需核对（不一定要改）​

core/api/api-client.service.ts —— 约 90 个方法的 URL 和请求体已按 02 v2.3 §3.8 契约预置。如果后端实现和文档有出入，只改这一个文件，不要改页面。
CORS + Cookie：后端必须允许前端域名跨域，且 refresh cookie（__Host-scr_rt）走 withCredentials: true（拦截器已开启）；本地联调建议后端把 apiBaseUrl 挂在 /api/v1 同源反代后面，可以完全绕开 CORS。
字段对不上时：core/api/api-types.ts 是唯一 DTO 定义处，改这里让后端响应映射进来。
收尾清理（联调稳定后）​

删除 src/app/core/demo-data.ts —— 同步清掉 app-store.service.ts 顶部各 signal(this.demo.xxx) 的种子行，改为空数组初始值（或直接由各页面 load() 拉取）。
删除两处演示残留：右下角「身份：普通/系统管理员」演示开关（app.html 的 .demo-toggle + UiState.toggleSystemAdmin，真实身份应读 GET /me 的 isSystemAdmin）、登录页「演示口令 demo1234」提示（auth.pages.ts）。
mockLatency: 350 会自动失效，不用管（只在 mock 分支生效）。
顺序建议：先通 #1+#2（登录 → /me → 默认组织落点），再按 Scrinalis-06-整体开发清单.md 的纵向切片顺序（VS1 登录 → VS2 建组织 → VS3 空间/页面…）逐条联调，每条切片后端只需要实现对应域名下的几个端点。联调中遇到 409 冲突、SYSADMIN_REQUIRED 等 A 档错误码，前端分支已按 03 v2.3 §6.1 预置好，后端按契约返回 code 即可自动落到对应 UI。
