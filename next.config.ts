import { withSentryConfig } from "@sentry/nextjs";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import path from "node:path";
import { readFileSync } from "node:fs";

const SENTRY_VERSION: string = JSON.parse(
  readFileSync(path.join(process.cwd(), "node_modules/@sentry/nextjs/package.json"), "utf8"),
).version;

// 👉 Configuración principal
const nextConfig: NextConfig = {
  transpilePackages: ["three", "@react-three/fiber", "@react-three/drei"],
  images: {
    unoptimized: true,
  },
  // Caché del build en el servidor (Hetzner managed): /usr/home no se puede listar.
  // Webpack registra como "dependencias del build" los archivos de los loaders que usa
  // (los de @sentry/nextjs) y al guardarlas sube por las carpetas padre → EACCES en
  // /usr/home → "Unable to snapshot resolve dependencies" → descartaba la caché y cada
  // deploy compilaba todo desde cero. Mismo arreglo que Next aplica a sus propios
  // archivos: sacarlas al terminar y cubrirlas con la versión de la caché (versión de
  // @sentry/nextjs), así una actualización de Sentry igual renueva la caché.
  // Si algún día la caché se comporta raro: borrar .next/cache.
  webpack(config, { dev }) {
    if (dev || !config.cache || typeof config.cache !== "object") return config;
    config.cache.buildDependencies = { defaultWebpack: [] };
    config.cache.version = `${config.cache.version}|sentry-${SENTRY_VERSION}`;
    config.plugins.push({
      apply(compiler: { hooks: { done: { tap: (n: string, f: (s: { compilation: { buildDependencies: Set<string> } }) => void) => void } } }) {
        compiler.hooks.done.tap("ila-build-deps", (stats) => {
          for (const dep of stats.compilation.buildDependencies) {
            if (dep.includes(`${path.sep}node_modules${path.sep}`)) {
              stats.compilation.buildDependencies.delete(dep);
            }
          }
        });
      },
    });
    return config;
  },
  eslint: {
    // 🚑 En producción no rompas el build por errores de ESLint
    ignoreDuringBuilds: true,
  },

  // ⚡️ Aquí añadimos las redirecciones permanentes
  async redirects() {
    return [
      {
        source: "/de/about/spenden", // la URL antigua
        destination: "/de/support/donations", // la URL nueva correcta
        permanent: true, // indica a Google que es un redirect 301 permanente
      },
    ];
  },
};

// 👉 Aplicar el plugin de next-intl
const withNextIntl = createNextIntlPlugin({
  // ya tienes definidos los locales en routing.ts
});

export default withSentryConfig(withNextIntl(nextConfig), {
  // For all available options, see:
  // https://www.npmjs.com/package/@sentry/webpack-plugin#options

  org: "ila-web",

  project: "javascript-nextjs",

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  // For all available options, see:
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

  // Upload a larger set of source maps for prettier stack traces (increases build time)
  widenClientFileUpload: true,

  // Uncomment to route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
  // This can increase your server load as well as your hosting bill.
  // Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
  // side errors will fail.
  // tunnelRoute: "/monitoring",

  webpack: {
    // Enables automatic instrumentation of Vercel Cron Monitors. (Does not yet work with App Router route handlers.)
    // See the following for more information:
    // https://docs.sentry.io/product/crons/
    // https://vercel.com/docs/cron-jobs
    automaticVercelMonitors: true,

    // Tree-shaking options for reducing bundle size
    treeshake: {
      // Automatically tree-shake Sentry logger statements to reduce bundle size
      removeDebugLogging: true,
    },
  }
});
