const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const axios = require('axios');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// 配置中间件
app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(express.static('.')); // 直接使用当前目录，不需要复制index.html

// 测试路由
app.get('/api/test', (req, res) => {
    res.json({ 
        message: 'API is working',
        timestamp: new Date().toISOString(),
        node_version: process.version,
        environment: process.env.NODE_ENV || 'development'
    });
});

// 健康检查
app.get('/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        timestamp: new Date().toISOString(),
        api_key_configured: !!process.env.TONGYI_API_KEY
    });
});

// 合同分析API
app.post('/api/analyze', async (req, res) => {
    try {
        const { text, lang = 'zh' } = req.body;
        
        console.log(`收到分析请求，语言: ${lang}, 文本长度: ${text?.length || 0}`);
        
        if (!text || text.trim().length < 5) {
            return res.status(400).json({
                success: false,
                error: '合同文本不能为空'
            });
        }
        
        // 使用环境变量中的API密钥
        const API_KEY = process.env.TONGYI_API_KEY;
        
        if (!API_KEY) {
            throw new Error('API密钥未配置，请设置TONGYI_API_KEY环境变量');
        }
        
        console.log('API密钥已配置，长度:', API_KEY.length);
        
        // 构建提示词
        let prompt;
        switch (lang) {
            case 'en':
                prompt = `As a professional trade lawyer, please analyze risks and improvement suggestions for this contract.\nFormat your response with clear sections and bullet points.\n\nContract text:\n${text}`;
                break;
            case 'es':
                prompt = `Como abogado profesional de comercio exterior, analice los riesgos y sugerencias de mejora de este contrato.\nFormate su respuesta con secciones claras y puntos de viñeta.\n\nTexto del contrato:\n${text}`;
                break;
            default:
                prompt = `作为专业外贸律师，请分析以下合同的风险点和改进建议。请使用清晰的结构化格式输出，包括风险点、法律依据和建议。\n\n合同文本：\n${text}`;
        }
        
        // 限制文本长度
        const limitedText = text.length > 2000 ? text.substring(0, 2000) + '...' : text;
        const finalPrompt = prompt.replace('${text}', limitedText);
        
        console.log('调用通义千问API...');
        
        const response = await axios.post(
            'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
            {
                model: "qwen-turbo",
                input: {
                    messages: [{
                        role: "user",
                        content: finalPrompt
                    }]
                },
                parameters: {
                    result_format: "message",
                    max_tokens: 1500,
                    temperature: 0.1
                }
            },
            {
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${API_KEY}`
                },
                timeout: 30000
            }
        );
        
        console.log('API调用成功，状态码:', response.status);
        
        let aiContent = '';
        const result = response.data;
        
        if (result.output) {
            if (result.output.choices && result.output.choices[0]) {
                aiContent = result.output.choices[0].message?.content || '';
            } else if (result.output.text) {
                aiContent = result.output.text;
            }
        }
        
        if (!aiContent) {
            console.warn('API返回内容为空');
            aiContent = "AI分析完成，但返回内容为空。";
        }
        
        console.log('AI返回内容长度:', aiContent.length);
        
        res.json({
            success: true,
            result: aiContent,
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error('分析错误详情:', error.message);
        console.error('错误堆栈:', error.stack);
        
        let errorMessage = '分析失败';
        let statusCode = 500;
        
        if (error.response) {
            statusCode = error.response.status;
            errorMessage = `API错误 (${statusCode})`;
            console.error('API错误响应:', JSON.stringify(error.response.data, null, 2));
            
            // 更详细的错误信息
            if (error.response.data && error.response.data.message) {
                errorMessage += `: ${error.response.data.message}`;
            }
            
            // 处理API密钥错误
            if (statusCode === 401 || statusCode === 403) {
                errorMessage = 'API密钥无效或已过期';
            }
        } else if (error.code === 'ECONNABORTED') {
            errorMessage = '请求超时，请稍后重试';
        } else if (error.message.includes('API密钥')) {
            errorMessage = 'API密钥配置错误';
        }
        
        res.status(statusCode).json({
            success: false,
            error: errorMessage,
            details: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// 默认路由 - 返回index.html
app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API not found' });
        return;
    }
    res.sendFile(path.join(__dirname, 'index.html'));
});

// 启动服务器
app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 服务器运行在 http://localhost:${PORT}`);
    console.log(`📊 健康检查: http://localhost:${PORT}/health`);
    console.log(`🔧 API测试: http://localhost:${PORT}/api/test`);
    console.log(`🔑 API密钥配置: ${process.env.TONGYI_API_KEY ? '已配置' : '未配置'}`);
});