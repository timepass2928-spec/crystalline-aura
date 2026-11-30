const path = require("path");

module.exports = {
  webpack: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
    configure: (webpackConfig) => {
      if (process.env.NODE_ENV === "production") {
        webpackConfig.plugins = webpackConfig.plugins.filter(
          (plugin) =>
            plugin.constructor &&
            plugin.constructor.name !== "ReactRefreshWebpackPlugin"
        );
      }
      return webpackConfig;
    },
  },
};
