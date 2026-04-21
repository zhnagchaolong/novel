// capacitor.config.ts
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.yourname.minireader', // 你的 APP 全球专属唯一标识id
  appName: '极简阅读', // 打好在手机底下拉起的名字
  webDir: 'public', // 不重要，我们要的是它全权包裹下面这个 URL
  server: {
    // !! 指向你的外网服务器（如果是本地联机真机调试，这填入你的 192.168.x.x局域网IP也行！！）
    url: "http://85.137.245.78:3001", 
    cleartext: true
  }
};

export default config;