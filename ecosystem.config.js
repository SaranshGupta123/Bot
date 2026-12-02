module.exports = {
  apps: [
    {
      name: "battamiz-antinuke-suite",
      script: "./antinuke.js",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      kill_timeout: 5000,
      env: {
        NODE_ENV: "production",
      },
      error_file: "./logs/antinuke-error.log",
      out_file: "./logs/antinuke-out.log",
      time: true,
    },
    {
      name: "discord-music-bot",
      script: "./music.js",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      kill_timeout: 5000,
      env: {
        NODE_ENV: "production",
      },
      error_file: "./logs/music-error.log",
      out_file: "./logs/music-out.log",
      time: true,
    },
  ],
};
