// 全局可变状态
import type { PageState } from '../types';

export const S = {
  busy: false,
  stopped: false,
  pageState: null as PageState | null,
  dirHandle: null as FileSystemDirectoryHandle | null,
  mbPromise: null as Promise<any> | null,
  worker: null as Worker | null,
  seq: 0,
  pending: new Map<number, any>(),
  execProgress: null as ((p: any) => void) | null,
  workerReady: false
};

export const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
