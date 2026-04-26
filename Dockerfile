# 阶层一：获取底层Node核心镜与必要的环境兼容
FROM node:20-alpine AS base

RUN apk update && apk upgrade --no-cache

# 阶层二：仅拉取环境中的依赖阶段——极其高效利用Docker缓存的奥义！
FROM base AS deps
RUN apk add --no-cache libc6-compat
RUN apk add --no-cache libc6-compat ca-certificates \
    && update-ca-certificates
WORKDIR /app

# 把所有可能影响到依赖包安装的文件通通先扔进来
COPY package.json package-lock.json* yarn.lock* pnpm-lock.yaml* ./
RUN \
  if [ -f pnpm-lock.yaml ]; then corepack enable pnpm && pnpm i --frozen-lockfile; \
  elif [ -f yarn.lock ]; then yarn --frozen-lockfile; \
  elif [ -f package-lock.json ]; then npm ci; \
  else echo "找不到本地包锁配置文件" && npm install; \
  fi

# 阶层三：重做编译建造
FROM base AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN npm run build 

# 阶层四：出包运行 (极其干净整洁的最终交付件)
FROM base AS runner
WORKDIR /app

# 🔴 修复点一和二：加入等号 "=" 消除警告
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

# 🔴 修复点三和四：加入等号 "=" 消除警告
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

CMD ["node", "server.js"]