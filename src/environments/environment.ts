/**
 * 环境配置 —— 后端接入开关。
 *
 * useMock = true  ：纯前端演示（内存态 Store，数据可增删改，刷新后重置）。
 * useMock = false ：全部请求走 ApiClient → {apiBaseUrl}（02 v2.3 §3.8 契约）。
 *
 * 接后端时只改这一个文件，页面代码零改动。
 */
/** TODO(api)【联调第 1 步】：useMock 改为 false、apiBaseUrl 指向后端网关。其余代码零改动。 */
export const environment = {
  production: false,
  /** 后端 API 前缀（不含尾斜杠）。任何请求载荷不得携带 orgKey（02 §1.3 硬约束）。 */
  apiBaseUrl: 'http://localhost:8080/api/v1',
  /** true = 无后端演示；false = 真实 HTTP 请求。 */
  useMock: true,
  /** 模拟网络延迟（ms），让加载骨架可见。设为 0 关闭。 */
  mockLatency: 350,
};
