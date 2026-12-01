// 用户脚本入口：页面加载后自动挂载悬浮按钮
import { mount } from '../ui/mount';

if (/(^|\.)bilibili\.com$/i.test(location.hostname)) {
  mount({ autoOpen: false });
}
