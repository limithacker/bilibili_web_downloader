export {};

declare global {
  interface Window {
    Mediabunny?: any;
    __bbLoaded?: boolean;
    __playinfo__?: any;
    __PLAYURL_HYDRATE_DATA__?: any;
    __INITIAL_STATE__?: any;
    showDirectoryPicker?: (opts?: any) => Promise<FileSystemDirectoryHandle>;
  }
}
