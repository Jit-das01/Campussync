import { useEffect, useState } from 'react'
import api, { errorMessage } from '../api'

export default function MyTickets() {
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/api/registrations/mine')
      .then(r => setTickets(r.data))
      .catch(err => setError(errorMessage(err, 'Could not load your tickets')))
      .finally(() => setLoading(false))
  }, [])

  const cancel = async (id) => {
    if (!window.confirm('Cancel this registration? Your seat will be released.')) return
    try {
      await api.delete(`/api/registrations/${id}`)
      setTickets(list => list.filter(t => t.id !== id))
      setError('')
    } catch (err) {
      setError(errorMessage(err, 'Could not cancel the registration'))
    }
  }

  return (
    <div>
      <h2 style={{color:'#fff',marginBottom:'20px'}}>My Tickets</h2>
      {loading && <p style={{color:'#aaa'}}>Loading your tickets...</p>}
      {error && <p style={{color:'#e94560'}}>{error}</p>}
      {!loading && !error && tickets.length === 0 && <p style={{color:'#aaa'}}>No registrations yet.</p>}
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(320px,1fr))',gap:'20px'}}>
        {tickets.map(t => (
          <div key={t.id} style={card}>
            <div style={{padding:'16px',borderBottom:'1px solid #0f3460'}}>
              <h3 style={{color:'#fff',margin:'0 0 6px'}}>{t.title}</h3>
              <p style={{color:'#aaa',fontSize:'14px',margin:'4px 0'}}>📅 {new Date(t.date).toLocaleString()}</p>
              <p style={{color:'#aaa',fontSize:'14px',margin:'4px 0'}}>📍 {t.venue}</p>
              <span style={{background: t.status==='attended'?'#4ecca3':t.status==='confirmed'?'#e94560':'#888',
                color:'#fff',padding:'3px 10px',borderRadius:'20px',fontSize:'12px'}}>
                {t.status.toUpperCase()}
              </span>
            </div>
            {t.qr_code && (
              <div style={{padding:'16px',textAlign:'center'}}>
                <p style={{color:'#aaa',fontSize:'13px',marginBottom:'10px'}}>Show this QR at the venue</p>
                <img src={t.qr_code} alt="QR Ticket" style={{width:'180px',height:'180px',borderRadius:'8px'}} />
              </div>
            )}
            {t.status === 'registered' && (
              <div style={{padding:'0 16px 16px',textAlign:'center'}}>
                <button onClick={() => cancel(t.id)} style={cancelBtn}>Cancel registration</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
const card={background:'#16213e',borderRadius:'10px',border:'1px solid #1a1a2e'}
const cancelBtn={background:'transparent',color:'#e94560',border:'1px solid #e94560',borderRadius:'6px',padding:'8px 14px',cursor:'pointer',fontSize:'14px'}
