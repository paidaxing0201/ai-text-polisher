import { useState, useEffect, useRef } from 'react'

interface StyleOption {
  key: string
  label: string
  prompt: string
}

const styleOptions: StyleOption[] = [
  { key: 'professional', label: '📝 更专业', prompt: '请用专业严谨的风格润色，使用正式用语，逻辑清晰，措辞严谨' },
  { key: 'literary', label: '✨ 更有文采', prompt: '请用优美生动的风格润色，使用修辞手法，语言富有感染力和画面感' },
  { key: 'casual', label: '💬 更口语化', prompt: '请用轻松口语的风格润色，像朋友聊天一样自然亲切' },
  { key: 'xiaohongshu', label: '📱 小红书风格', prompt: '请用小红书风格，带适当 emoji，活泼亲切' },
  { key: 'concise', label: '🎯 更简洁', prompt: '请精炼润色，去除废话，保留核心信息，言简意赅' },
]

const MAX_RETRIES = 2
const RETRY_DELAY = 1000
const TIMEOUT_WARNING_15S = 15000
const TIMEOUT_WARNING_30S = 30000
const TIMEOUT_WARNING_60S = 60000

type TimeoutStage = 0 | 1 | 2 | 3

function LoadingAnimation() {
  return (
    <div className="flex items-center justify-center gap-2">
      <span className="text-gray-500 text-base">AI 正在润色</span>
      <div className="flex gap-1">
        <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
        <span className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
        <span className="w-2 h-2 bg-pink-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
      </div>
    </div>
  )
}

function TextPolish() {
  // ==================== 开发模式开关 ====================
  // 将此值改为 true 启用开发模式（模拟数据，无需网络请求）
  // 将此值改为 false 启用生产模式（真实 API 请求）
  const USE_MOCK = true
  // =====================================================

  const [inputText, setInputText] = useState('')
  const [result, setResult] = useState('')
  const [isPolishing, setIsPolishing] = useState(false)
  const [selectedStyle, setSelectedStyle] = useState('literary')
  const [error, setError] = useState('')
  const [timeoutStage, setTimeoutStage] = useState<TimeoutStage>(0)
  const [showCopied, setShowCopied] = useState(false)
  const timeoutRef15 = useRef<ReturnType<typeof setTimeout> | null>(null)
  const timeoutRef30 = useRef<ReturnType<typeof setTimeout> | null>(null)
  const timeoutRef60 = useRef<ReturnType<typeof setTimeout> | null>(null)
  const copiedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mockIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    return () => {
      if (timeoutRef15.current) clearTimeout(timeoutRef15.current)
      if (timeoutRef30.current) clearTimeout(timeoutRef30.current)
      if (timeoutRef60.current) clearTimeout(timeoutRef60.current)
      if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current)
      if (mockIntervalRef.current) clearInterval(mockIntervalRef.current)
    }
  }, [])

  const handleCopy = async () => {
    if (!result) return
    
    try {
      await navigator.clipboard.writeText(result)
      setShowCopied(true)
      
      if (copiedTimeoutRef.current) {
        clearTimeout(copiedTimeoutRef.current)
      }
      
      copiedTimeoutRef.current = setTimeout(() => {
        setShowCopied(false)
        copiedTimeoutRef.current = null
      }, 1500)
    } catch (err) {
      console.error('复制失败:', err)
    }
  }

  const parseErrorResponse = (errorText: string, status: number): string => {
    if (status === 500) {
      return '服务器暂时繁忙，请稍后重试'
    }
    if (status === 401) {
      return 'API Key 无效，请检查配置'
    }
    
    try {
      const errorJson = JSON.parse(errorText)
      if (errorJson.error) {
        const error = errorJson.error
        
        if (error.code === 'too_many_requests' || error.type === 'rate_limit_error') {
          return '服务器资源暂时紧张，请稍后再试，或切换到其他模型'
        }
        
        if (error.message) {
          return error.message
        }
      }
      if (errorJson.message) {
        return errorJson.message
      }
    } catch (e) {
      console.debug('解析错误响应失败:', e)
    }
    
    if (status === 400) {
      return errorText || '请求参数错误'
    }
    return errorText || `HTTP ${status}`
  }

  const fetchWithRetry = async (requestBody: string, retries: number = 0): Promise<Response> => {
    const response = await fetch('/api/polish', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: requestBody,
    })

    if (!response.ok && response.status === 500 && retries < MAX_RETRIES) {
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY * (retries + 1)))
      return fetchWithRetry(requestBody, retries + 1)
    }

    return response
  }

  const handlePolish = async () => {
    if (!inputText.trim()) return

    setIsPolishing(true)
    setResult('')
    setError('')
    setTimeoutStage(0)
    setShowCopied(false)

    if (timeoutRef15.current) clearTimeout(timeoutRef15.current)
    if (timeoutRef30.current) clearTimeout(timeoutRef30.current)
    if (timeoutRef60.current) clearTimeout(timeoutRef60.current)
    if (mockIntervalRef.current) clearInterval(mockIntervalRef.current)

    timeoutRef15.current = setTimeout(() => {
      setTimeoutStage(1)
    }, TIMEOUT_WARNING_15S)

    timeoutRef30.current = setTimeout(() => {
      setTimeoutStage(2)
    }, TIMEOUT_WARNING_30S)

    timeoutRef60.current = setTimeout(() => {
      setTimeoutStage(3)
    }, TIMEOUT_WARNING_60S)

    // ==================== 开发模式（模拟数据）====================
    if (USE_MOCK) {
      console.log('=== 开发模式：使用模拟数据 ===')
      const mockResult = `✨ [模拟测试] ${inputText}`
      let index = 0

      mockIntervalRef.current = setInterval(() => {
        if (index < mockResult.length) {
          setResult(prev => prev + mockResult[index])
          index++
        } else {
          if (mockIntervalRef.current) {
            clearInterval(mockIntervalRef.current)
            mockIntervalRef.current = null
          }
          
          if (timeoutRef15.current) { clearTimeout(timeoutRef15.current); timeoutRef15.current = null }
          if (timeoutRef30.current) { clearTimeout(timeoutRef30.current); timeoutRef30.current = null }
          if (timeoutRef60.current) { clearTimeout(timeoutRef60.current); timeoutRef60.current = null }
          setIsPolishing(false)
        }
      }, 50) // 模拟打字速度，每50ms输出一个字符
      return
    }
    // ============================================================

    // ==================== 生产模式（真实 API 请求）====================
    const selectedStyleOption = styleOptions.find(s => s.key === selectedStyle)
    const stylePrompt = selectedStyleOption ? selectedStyleOption.prompt : ''

    const requestBody = JSON.stringify({
      model: "LongCat-Flash-Thinking-2601",
      stream: true,
      messages: [
        {
          role: "system",
          content: `${stylePrompt}\n\n请直接返回润色后的文案，不要有其他解释。`
        },
        {
          role: "user",
          content: inputText
        }
      ]
    })

    try {
      const response = await fetchWithRetry(requestBody)

      if (!response.ok) {
        const errorText = await response.text()
        const detailedError = parseErrorResponse(errorText, response.status)
        throw new Error(detailedError)
      }

      const reader = response.body?.getReader()
      if (!reader) {
        throw new Error('无法获取响应流')
      }

      const decoder = new TextDecoder('utf-8', { fatal: true })
      let buffer = ''

      while (true) {
        const { value, done: isDone } = await reader.read()
        
        if (value) {
          try {
            buffer += decoder.decode(value, { stream: !isDone })
          } catch (e) {
            console.warn('解码失败，可能是边界字符:', e)
            buffer += decoder.decode(value)
          }
        }

        while (buffer.includes('\n')) {
          const lineEnd = buffer.indexOf('\n')
          const line = buffer.substring(0, lineEnd).trim()
          buffer = buffer.substring(lineEnd + 1)

          if (line.startsWith('data: ')) {
            const dataStr = line.substring(6).trim()
            
            if (dataStr === '[DONE]') {
              return
            }

            if (dataStr && dataStr !== '') {
              try {
                const data = JSON.parse(dataStr)
                const content = data.choices?.[0]?.delta?.content
                if (content) {
                  setResult(prev => prev + content)
                }
              } catch (parseError) {
                console.debug('解析 SSE 数据失败:', parseError, '原始数据:', dataStr)
              }
            }
          }
        }

        if (isDone) {
          if (buffer.trim()) {
            console.debug('剩余未处理的 buffer:', buffer)
          }
          return
        }
      }
    } catch (err) {
      console.error('润色请求失败:', err)
      const errorMessage = err instanceof Error ? err.message : '未知错误'
      setError(`😢 ${errorMessage}`)
    } finally {
      if (timeoutRef15.current) { clearTimeout(timeoutRef15.current); timeoutRef15.current = null }
      if (timeoutRef30.current) { clearTimeout(timeoutRef30.current); timeoutRef30.current = null }
      if (timeoutRef60.current) { clearTimeout(timeoutRef60.current); timeoutRef60.current = null }
      setIsPolishing(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-200 via-indigo-300 to-purple-400 flex items-center justify-center py-12 px-4">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent tracking-tight mb-4">
            方案润色器
          </h1>
          <p className="text-lg text-gray-500">
            让您的文案更加专业优雅
          </p>
        </div>

        <div className="bg-white rounded-3xl shadow-xl shadow-indigo-100/50 p-8 md:p-10">
          <div className="mb-8">
            <label className="block text-sm font-medium text-gray-700 mb-3">
              待润色文案
            </label>
            <textarea
              className="w-full h-40 px-5 py-4 text-gray-800 bg-gray-50 border border-indigo-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-purple-300 focus:border-transparent resize-none placeholder-gray-400 transition-all duration-200 hover:border-indigo-300"
              placeholder="请输入需要润色的文案内容..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
            />
          </div>

          <div className="mb-8">
            <label className="block text-sm font-medium text-gray-700 mb-3">
              润色风格
            </label>
            <div className="flex flex-wrap gap-2">
              {styleOptions.map((option) => (
                <button
                  key={option.key}
                  onClick={() => setSelectedStyle(option.key)}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ${
                    selectedStyle === option.key
                      ? 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-md'
                      : 'bg-white text-gray-600 border border-gray-300 hover:border-indigo-300 hover:text-indigo-600'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handlePolish}
            disabled={isPolishing || !inputText.trim()}
            className={`w-full py-4 px-6 rounded-2xl font-semibold text-white text-base transition-all duration-300 ${
              isPolishing || !inputText.trim()
                ? 'bg-gray-300 cursor-not-allowed shadow-sm'
                : 'bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 active:scale-[0.98] shadow-lg hover:shadow-xl'
            }`}
          >
            {isPolishing ? 'AI 润色中...' : '开始润色'}
          </button>

          <div className="mt-10">
            <label className="block text-sm font-medium text-gray-700 mb-3">
              润色结果
            </label>
            <div className="min-h-44 p-5 rounded-2xl bg-indigo-50 transition-all duration-300 relative">
              {error ? (
                <p className="text-red-500 leading-relaxed text-base">{error}</p>
              ) : isPolishing && !result ? (
                <div className="h-full flex flex-col items-center justify-center">
                  <LoadingAnimation />
                  {timeoutStage >= 1 && (
                    <p className={`mt-4 text-sm animate-pulse ${timeoutStage >= 3 ? 'text-red-500' : timeoutStage >= 2 ? 'text-orange-500' : 'text-amber-500'}`}>
                      {timeoutStage >= 3 ? '🙇 AI 已经磕头谢罪，精彩真的立刻马上呈现...' : timeoutStage >= 2 ? '🔥 AI 正在玩命加载中...' : '⏳ AI 正在深度思考中，请耐心等待...'}
                    </p>
                  )}
                </div>
              ) : result ? (
                <>
                  <p className="text-gray-700 leading-relaxed text-base whitespace-pre-line">{result}</p>
                  <button
                    onClick={handleCopy}
                    className="absolute bottom-3 right-3 px-3 py-1.5 bg-white border border-indigo-200 rounded-lg text-sm font-medium text-indigo-600 hover:bg-indigo-50 hover:border-indigo-300 transition-all duration-200 shadow-sm hover:shadow"
                  >
                    {showCopied ? '✅ 已复制' : '📋 复制'}
                  </button>
                </>
              ) : (
                <p className="text-gray-400 text-center h-full flex items-center justify-center text-base">
                  润色后的文案将在这里显示
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="text-center mt-8 px-4">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/60 backdrop-blur-sm rounded-full text-gray-500 text-sm font-medium shadow-sm">
            <span className="w-2 h-2 bg-indigo-400 rounded-full"></span>
            <span>💡 输入文案后点击「开始润色」按钮，系统将为您优化文案</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default TextPolish