#!/bin/bash

echo "开始部署外贸合同分析助手..."

# 1. 检查Node.js
if ! command -v node &> /dev/null; then
    echo "安装Node.js..."
    curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
    apt install -y nodejs
fi

echo "Node.js版本: $(node -v)"

# 2. 进入项目目录
cd /root/contract-analyzer

# 3. 设置npm镜像
npm config set registry https://registry.npmmirror.com

# 4. 安装依赖
echo "安装依赖..."
npm install --production --no-optional

# 5. 设置API密钥环境变量
export TONGYI_API_KEY="sk-81dd44c8f7104ba6aa1146a5104d3139"

# 6. 启动应用
echo "启动应用..."
node server.js