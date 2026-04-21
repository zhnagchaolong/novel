const BASE = 'https://www.xbiquge.la';

async function check(label, url) {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9',
      },
    });
    const text = await res.text();
    console.log(`${label}: HTTP ${res.status}, body length ${text.length}`);
    return res.ok && text.length > 500;
  } catch (e) {
    console.log(`${label}: FAILED - ${e.message}`);
    return false;
  }
}

console.log('=== 检测数据源可用性 ===\n');
const ok1 = await check('首页', BASE + '/');
const ok2 = await check('搜索', BASE + '/modules/article/waps.php?searchkey=%E6%96%97%E7%A0%B4');
const ok3 = await check('书籍页', BASE + '/7/7877/');
const ok4 = await check('章节页', BASE + '/7/7877/3595785.html');

console.log('\n=== 结论 ===');
if (ok1 && ok2 && ok3 && ok4) {
  console.log('✅ xbiquge.la 当前完全可用');
} else if (ok2 || ok3) {
  console.log('⚠️ 部分接口可用，可能首页有反爬');
} else {
  console.log('❌ xbiquge.la 在你当前网络环境下无法访问');
  console.log('   建议：更换 DNS（如 223.5.5.5 / 8.8.8.8）或开启代理后重试');
}
