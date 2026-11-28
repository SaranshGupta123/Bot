module.exports = {
  apps: [
    {
      name: "discord-music-bot",
      script: "./music.js",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
      },
      error_file: "./logs/music-error.log",
      out_file: "./logs/music-out.log",
      time: true,
    },
  ],
};
