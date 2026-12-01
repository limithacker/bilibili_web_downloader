// 共享类型定义

export interface Quality {
  id: number;
  name: string;
}

export interface DashStream {
  id: number;
  bandwidth: number;
  width?: number;
  height?: number;
  codecs?: string;
  codecid?: number;
  size?: number;
  base_url?: string;
  baseUrl?: string;
  backup_url?: string[];
  backupUrl?: string[];
}

export interface Dash {
  video: DashStream[];
  audio: DashStream[];
  duration?: number;
}

export interface Streams {
  video: DashStream;
  audio: DashStream | null;
  vURLs: string[];
  aURLs: string[];
}

export interface PlayItem {
  bvid: string;
  aid?: number;
  cid?: number;
  epId?: number;
  title: string;
}

export interface Season {
  label: string;
  title?: string;
  episodes: PlayItem[];
}

export interface Listing {
  label: string;
  title?: string;
  total: number;
  sid: string;
}

export interface PageState {
  kind?: string;
  bvid: string;
  aid?: number;
  cid?: number;
  epId?: number;
  title: string;
  pn?: number;
  pages: { page: number; cid: number }[];
  season?: Season | null;
  listing?: Listing | null;
  dash?: Dash;
  qualities?: Quality[];
  est?: number;
}

export type Mode = 'mp4' | 'mp3' | 'm4a';
