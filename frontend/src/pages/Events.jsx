import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { errorMessage } from '../api'

export default function Events() {
  const [events, setEvents] = useState([])
  const [msg, setMsg] = useState('')
  const user = JSON.parse(localStorage.getItem('user') || 'null')
  const navigate = useNavigate()
  const loggedIn = Boolean(localStorage.getItem('token'))
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    document.title = 'Upcoming campus events - CampusSync'
    api.get('/api/events')
      .then(r => setEvents(r.data))
      .catch(err => setLoadError(errorMessage(err, 'Could not load events. The server may be waking up, try again in a moment.')))
      .finally(() => setLoading(false))
  }, [])

  const register = async (event_id) => {
    if (!loggedIn) { navigate('/login'); return }
    try {
      await api.post('/api/registrations', { event_id })
      setMsg('Registered! Check My Tickets for your QR code.')
      setEvents(ev => ev.map(e => e.id === event_id ? { ...e, seats_left: e.seats_left - 1 } : e))
    } catch (err) {
      setMsg(errorMessage(err, 'Could not register for this event'))
    }
  }

  const remove = async (id) => {
    if (!window.confirm('Delete this event?')) return
    try {
      await api.delete(`/api/events/${id}`)
      setEvents(ev => ev.filter(e => e.id !== id))
      setMsg('Event deleted')
    } catch (err) {
      setMsg(errorMessage(err, 'Could not delete the event'))
    }
  }

  return (
    <div>
      <h2 style={{color:'#fff',marginBottom:'20px'}}>Upcoming Events</h2>
      {msg && <p style={{color:'#4ecca3',marginBottom:'16px'}}>{msg}</p>}
      {loading && <p style={{color:'#aaa'}}>Loading events...</p>}
      {loadError && <p style={{color:'#e94560'}}>{loadError}</p>}
      {!loading && !loadError && events.length === 0 && <p style={{color:'#aaa'}}>No events yet. Organizers can create events.</p>}
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))',gap:'20px'}}>
        {events.map(e => (
          <div key={e.id} style={card}>
            <div style={{background:'#e94560',borderRadius:'8px 8px 0 0',padding:'10px 16px'}}>
              <span style={{color:'#fff',fontSize:'12px',fontWeight:'bold'}}>{e.department || 'ALL'}</span>
            </div>
            <div style={{padding:'16px'}}>
              <h3 style={{color:'#fff',margin:'0 0 8px'}}>{e.title}</h3>
              <p style={{color:'#aaa',fontSize:'14px',margin:'4px 0'}}>📅 {new Date(e.date).toLocaleString()}</p>
              <p style={{color:'#aaa',fontSize:'14px',margin:'4px 0'}}>📍 {e.venue}</p>
              <p style={{color:'#aaa',fontSize:'14px',margin:'4px 0'}}>👤 {e.organizer_name || 'Admin'}</p>
              <p style={{color: e.seats_left > 0 ? '#4ecca3' : '#e94560', fontSize:'14px',margin:'8px 0'}}>
                🪑 {e.seats_left} / {e.capacity} seats left
              </p>
              {e.description && <p style={{color:'#ccc',fontSize:'13px',margin:'8px 0'}}>{e.description}</p>}
              <button
                onClick={() => register(e.id)}
                disabled={e.seats_left <= 0}
                style={{...btn, background: e.seats_left > 0 ? '#e94560' : '#555', cursor: e.seats_left > 0 ? 'pointer' : 'not-allowed'}}
              >
                {e.seats_left <= 0 ? 'Full' : loggedIn ? 'Register Now' : 'Log in to register'}
              </button>
              {user && (user.role === 'admin' || user.id === e.organizer_id) && (
                <button onClick={() => remove(e.id)}
                  style={{...btn, background:'transparent', border:'1px solid #e94560', color:'#e94560', cursor:'pointer'}}>
                  Delete Event
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
const card={background:'#16213e',borderRadius:'10px',overflow:'hidden',border:'1px solid #1a1a2e'}
const btn={display:'block',width:'100%',padding:'10px',color:'#fff',border:'none',borderRadius:'6px',fontSize:'15px',marginTop:'12px'}
