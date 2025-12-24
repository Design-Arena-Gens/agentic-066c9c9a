import { useState, useEffect } from 'react'

export default function FacebookArchiver() {
  const [appId, setAppId] = useState('')
  const [appSecret, setAppSecret] = useState('')
  const [accessToken, setAccessToken] = useState('')
  const [userId, setUserId] = useState('')
  const [isArchiving, setIsArchiving] = useState(false)
  const [logs, setLogs] = useState([])
  const [stats, setStats] = useState({ posts: 0, photos: 0, archived: 0, errors: 0 })
  const [step, setStep] = useState(1)
  const [progress, setProgress] = useState(0)

  const addLog = (message, type = 'info') => {
    setLogs(prev => [...prev, { message, type, timestamp: new Date().toLocaleTimeString() }])
  }

  const getLoginUrl = () => {
    if (!appId) return ''
    const redirectUri = encodeURIComponent(window.location.origin)
    const permissions = 'user_posts,user_photos'
    return `https://www.facebook.com/v18.0/dialog/oauth?client_id=${appId}&redirect_uri=${redirectUri}&scope=${permissions}&response_type=token`
  }

  useEffect(() => {
    const hash = window.location.hash
    if (hash && hash.includes('access_token=')) {
      const token = hash.split('access_token=')[1].split('&')[0]
      setAccessToken(token)
      setStep(2)
      window.history.replaceState(null, null, window.location.pathname)
      addLog('Token de acesso obtido com sucesso!', 'success')
    }
  }, [])

  const fetchUserData = async () => {
    if (!accessToken) {
      addLog('Token de acesso não encontrado', 'error')
      return
    }

    try {
      addLog('Buscando informações do usuário...', 'info')
      const response = await fetch(`https://graph.facebook.com/v18.0/me?access_token=${accessToken}`)
      const data = await response.json()

      if (data.error) {
        addLog(`Erro: ${data.error.message}`, 'error')
        return
      }

      setUserId(data.id)
      addLog(`Usuário conectado: ${data.name} (ID: ${data.id})`, 'success')
      setStep(3)
    } catch (error) {
      addLog(`Erro ao buscar usuário: ${error.message}`, 'error')
    }
  }

  const archivePosts = async () => {
    if (!accessToken || !userId) {
      addLog('Token ou ID do usuário não encontrado', 'error')
      return
    }

    setIsArchiving(true)
    setLogs([])
    setStats({ posts: 0, photos: 0, archived: 0, errors: 0 })
    setProgress(0)

    try {
      addLog('Iniciando processo de arquivamento...', 'info')

      // Buscar posts
      addLog('Buscando posts...', 'info')
      let postsUrl = `https://graph.facebook.com/v18.0/${userId}/posts?fields=id,message,created_time,story&access_token=${accessToken}&limit=100`
      let allPosts = []
      let postsProcessed = 0

      while (postsUrl) {
        const response = await fetch(postsUrl)
        const data = await response.json()

        if (data.error) {
          addLog(`Erro ao buscar posts: ${data.error.message}`, 'error')
          setStats(prev => ({ ...prev, errors: prev.errors + 1 }))
          break
        }

        if (data.data && data.data.length > 0) {
          allPosts = [...allPosts, ...data.data]
          addLog(`Encontrados ${data.data.length} posts (Total: ${allPosts.length})`, 'info')
          setStats(prev => ({ ...prev, posts: allPosts.length }))
        }

        postsUrl = data.paging?.next || null

        if (!postsUrl) break
        await new Promise(resolve => setTimeout(resolve, 500))
      }

      // Arquivar posts
      addLog(`Arquivando ${allPosts.length} posts...`, 'info')
      for (let i = 0; i < allPosts.length; i++) {
        const post = allPosts[i]
        try {
          const archiveResponse = await fetch(
            `https://graph.facebook.com/v18.0/${post.id}?is_hidden=true&access_token=${accessToken}`,
            { method: 'POST' }
          )
          const archiveData = await archiveResponse.json()

          if (archiveData.success) {
            postsProcessed++
            setStats(prev => ({ ...prev, archived: prev.archived + 1 }))
            addLog(`Post ${post.id} arquivado com sucesso`, 'success')
          } else {
            setStats(prev => ({ ...prev, errors: prev.errors + 1 }))
            addLog(`Erro ao arquivar post ${post.id}`, 'error')
          }
        } catch (error) {
          setStats(prev => ({ ...prev, errors: prev.errors + 1 }))
          addLog(`Erro ao arquivar post ${post.id}: ${error.message}`, 'error')
        }

        setProgress(Math.round(((i + 1) / allPosts.length) * 50))
        await new Promise(resolve => setTimeout(resolve, 300))
      }

      // Buscar fotos
      addLog('Buscando fotos...', 'info')
      let photosUrl = `https://graph.facebook.com/v18.0/${userId}/photos/uploaded?fields=id,created_time&access_token=${accessToken}&limit=100`
      let allPhotos = []

      while (photosUrl) {
        const response = await fetch(photosUrl)
        const data = await response.json()

        if (data.error) {
          addLog(`Erro ao buscar fotos: ${data.error.message}`, 'error')
          setStats(prev => ({ ...prev, errors: prev.errors + 1 }))
          break
        }

        if (data.data && data.data.length > 0) {
          allPhotos = [...allPhotos, ...data.data]
          addLog(`Encontradas ${data.data.length} fotos (Total: ${allPhotos.length})`, 'info')
          setStats(prev => ({ ...prev, photos: allPhotos.length }))
        }

        photosUrl = data.paging?.next || null

        if (!photosUrl) break
        await new Promise(resolve => setTimeout(resolve, 500))
      }

      // Arquivar fotos
      addLog(`Arquivando ${allPhotos.length} fotos...`, 'info')
      for (let i = 0; i < allPhotos.length; i++) {
        const photo = allPhotos[i]
        try {
          const archiveResponse = await fetch(
            `https://graph.facebook.com/v18.0/${photo.id}?is_hidden=true&access_token=${accessToken}`,
            { method: 'POST' }
          )
          const archiveData = await archiveResponse.json()

          if (archiveData.success) {
            setStats(prev => ({ ...prev, archived: prev.archived + 1 }))
            addLog(`Foto ${photo.id} arquivada com sucesso`, 'success')
          } else {
            setStats(prev => ({ ...prev, errors: prev.errors + 1 }))
            addLog(`Erro ao arquivar foto ${photo.id}`, 'error')
          }
        } catch (error) {
          setStats(prev => ({ ...prev, errors: prev.errors + 1 }))
          addLog(`Erro ao arquivar foto ${photo.id}: ${error.message}`, 'error')
        }

        setProgress(50 + Math.round(((i + 1) / allPhotos.length) * 50))
        await new Promise(resolve => setTimeout(resolve, 300))
      }

      setProgress(100)
      addLog('Processo de arquivamento concluído!', 'success')
    } catch (error) {
      addLog(`Erro geral: ${error.message}`, 'error')
      setStats(prev => ({ ...prev, errors: prev.errors + 1 }))
    } finally {
      setIsArchiving(false)
    }
  }

  return (
    <div className="container">
      <h1>🗄️ Arquivador Automático do Facebook</h1>
      <p className="subtitle">Arquive todos os seus posts e fotos automaticamente</p>

      <div className="warning-box">
        <h3>⚠️ Aviso Importante</h3>
        <p>
          Este aplicativo requer uma App do Facebook Developer. O Facebook limita o acesso à API
          e você precisa criar seu próprio aplicativo para obter as permissões necessárias.
          Siga as instruções abaixo para configurar.
        </p>
      </div>

      {step === 1 && (
        <div className="section">
          <h2>Passo 1: Configurar App do Facebook</h2>
          <ol>
            <li>Acesse <a href="https://developers.facebook.com/apps/" target="_blank" rel="noopener noreferrer">Facebook Developers</a></li>
            <li>Clique em "Criar App" e escolha "Outro" como tipo</li>
            <li>Escolha "Negócio" como caso de uso</li>
            <li>Dê um nome ao seu app e crie</li>
            <li>No painel do app, vá em Configurações → Básico</li>
            <li>Copie o "ID do App" e "Chave Secreta do App"</li>
            <li>Em "Domínios do App", adicione: <code>{typeof window !== 'undefined' ? window.location.hostname : ''}</code></li>
            <li>Em "URLs de Redirecionamento OAuth Válidos", adicione: <code>{typeof window !== 'undefined' ? window.location.origin : ''}</code></li>
            <li>Ative o produto "Facebook Login"</li>
          </ol>

          <div className="input-group">
            <label>ID do App:</label>
            <input
              type="text"
              value={appId}
              onChange={(e) => setAppId(e.target.value)}
              placeholder="Digite o ID do seu app"
            />
          </div>

          <div className="input-group">
            <label>Chave Secreta do App (opcional):</label>
            <input
              type="password"
              value={appSecret}
              onChange={(e) => setAppSecret(e.target.value)}
              placeholder="Digite a chave secreta"
            />
          </div>

          <button
            onClick={() => window.location.href = getLoginUrl()}
            disabled={!appId}
          >
            Conectar com Facebook
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="section">
          <h2>Passo 2: Verificar Conexão</h2>
          <div className="status success">
            ✓ Conectado ao Facebook com sucesso!
          </div>
          <p>Token de acesso obtido. Clique abaixo para buscar suas informações.</p>
          <button onClick={fetchUserData}>Buscar Informações do Usuário</button>
        </div>
      )}

      {step === 3 && (
        <>
          <div className="section">
            <h2>Passo 3: Arquivar Conteúdo</h2>
            <div className="status info">
              ℹ️ Usuário: ID {userId}
            </div>
            <p>Clique no botão abaixo para iniciar o arquivamento de todos os seus posts e fotos.</p>
            <button
              onClick={archivePosts}
              disabled={isArchiving}
              className="secondary"
            >
              {isArchiving ? 'Arquivando...' : 'Iniciar Arquivamento'}
            </button>
          </div>

          {(stats.posts > 0 || stats.photos > 0) && (
            <div className="stats">
              <div className="stat-card">
                <div className="stat-number">{stats.posts}</div>
                <div className="stat-label">Posts Encontrados</div>
              </div>
              <div className="stat-card">
                <div className="stat-number">{stats.photos}</div>
                <div className="stat-label">Fotos Encontradas</div>
              </div>
              <div className="stat-card">
                <div className="stat-number">{stats.archived}</div>
                <div className="stat-label">Itens Arquivados</div>
              </div>
              <div className="stat-card">
                <div className="stat-number">{stats.errors}</div>
                <div className="stat-label">Erros</div>
              </div>
            </div>
          )}

          {isArchiving && (
            <div>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${progress}%` }}></div>
              </div>
              <div style={{ textAlign: 'center', color: '#666', marginTop: '10px' }}>
                {progress}% concluído
              </div>
            </div>
          )}

          {logs.length > 0 && (
            <div className="log-container">
              {logs.map((log, index) => (
                <div key={index} className={`log-entry ${log.type}`}>
                  [{log.timestamp}] {log.message}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <div className="section">
        <h2>📖 Como Funciona</h2>
        <p>
          Este aplicativo usa a API Graph do Facebook para buscar e arquivar automaticamente
          todos os seus posts e fotos. O processo é feito em lotes para garantir estabilidade.
        </p>
        <p>
          <strong>Limitações:</strong> A API do Facebook tem limites de taxa. Para grandes
          volumes de conteúdo, o processo pode levar algum tempo.
        </p>
      </div>
    </div>
  )
}
