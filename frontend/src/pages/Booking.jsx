import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createBooking, getAvailabilityInfo, getCachedServices, getServices } from '../api/client';
import { logActivity } from '../api/userClient';
import { useApp } from '../context/AppContext';
import { useUserAuth } from '../context/UserAuthContext';
import StaffCards from '../components/StaffCards';
import StaffProfileCard from '../components/StaffProfileCard';

const FALLBACK_SLOTS = [];

const Booking = () => {
  const navigate = useNavigate();
  const { selectedService, setSelectedService } = useApp();
  const { user } = useUserAuth();

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });

  const [services, setServices] = useState(() =>
    getCachedServices().filter((s) => s.id !== 'virt' && s.active !== false)
  );
  const [servicesLoading, setServicesLoading] = useState(services.length === 0);
  const [category, setCategory] = useState('All');
  const [serviceId, setServiceId] = useState(
    selectedService?.id && selectedService.id !== 'virt' ? selectedService.id : ''
  );

  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [slots, setSlots] = useState(FALLBACK_SLOTS);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [closedMsg, setClosedMsg] = useState('');
  const [staff, setStaff] = useState('');

  const [details, setDetails] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    email: user?.email || '',
    note: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    logActivity('booking_page');
  }, []);

  useEffect(() => {
    if (!user) return;
    setDetails((prev) => ({
      ...prev,
      name: prev.name || user.name || '',
      phone: prev.phone || user.phone || '',
      email: prev.email || user.email || '',
    }));
  }, [user]);

  useEffect(() => {
    getServices()
      .then((list) => {
        const activeInPerson = (list || []).filter((s) => s.id !== 'virt' && s.active !== false);
        setServices(activeInPerson);
        setServiceId((prev) => {
          if (prev && activeInPerson.some((s) => s.id === prev)) return prev;
          if (selectedService?.id && activeInPerson.some((s) => s.id === selectedService.id)) {
            return selectedService.id;
          }
          return activeInPerson[0]?.id || '';
        });
      })
      .catch(() => {})
      .finally(() => setServicesLoading(false));
  }, [selectedService?.id]);

  const categories = useMemo(() => {
    const raw = Array.from(new Set(services.map((s) => s.category || 'Facials')));
    return [
      'All',
      ...raw.filter((c) => c === 'Express'),
      ...raw.filter((c) => c !== 'Express'),
    ];
  }, [services]);

  const filteredServices = useMemo(
    () =>
      category === 'All'
        ? services
        : services.filter((s) => (s.category || 'Facials') === category),
    [services, category]
  );

  const chosenService = useMemo(
    () => services.find((s) => s.id === serviceId) || null,
    [services, serviceId]
  );

  useEffect(() => {
    if (!selectedDate || !serviceId) return;
    let cancelled = false;
    setSlotsLoading(true);
    setSelectedTime('');
    setClosedMsg('');
    setError('');
    getAvailabilityInfo(selectedDate, serviceId)
      .then(({ slots: list, closed, staff: who }) => {
        if (cancelled) return;
        setClosedMsg(closed || '');
        setStaff(who || '');
        setSlots(list || []);
      })
      .catch(() => {
        if (cancelled) return;
        setSlots([]);
        setError('Could not load available times right now. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setSlotsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDate, serviceId]);

  const handleServiceSelect = (svc) => {
    setServiceId(svc.id);
    setSelectedService?.(svc);
    setSelectedTime('');
    setError('');
  };

  const handleInputChange = (e) => {
    setDetails((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!chosenService) return setError('Please select a service.');
    if (!selectedDate) return setError('Please select a date.');
    if (closedMsg) return setError(`${closedMsg}. Please choose another date.`);
    if (!selectedTime) return setError('Please select an available time slot.');
    if (!details.name.trim() || !details.email.trim()) {
      return setError('Please enter your name and email address.');
    }

    setSubmitting(true);
    try {
      const booking = await createBooking({
        serviceId: chosenService.id,
        date: selectedDate,
        slot: selectedTime,
        name: details.name.trim(),
        email: details.email.trim(),
        phone: details.phone.trim(),
        note: details.note.trim(),
        mode: 'in-person',
        type: 'visit',
      });
      navigate('/confirmation', { state: { booking, service: chosenService } });
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          'Could not complete your booking. Please check your details and try again.'
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="view booking-page-wrapper">
      <style>{`
        .booking-page-wrapper {
          min-height: 100vh;
          background: #FAF7F2;
          padding: 125px 20px 80px;
          font-family: "DM Sans", system-ui, sans-serif;
          color: #2B2016;
          display: flex;
          justify-content: center;
        }

        .booking-container {
          width: 100%;
          max-width: 960px;
          margin: 0 auto;
        }

        .booking-hero {
          text-align: center;
          margin-bottom: 34px;
        }

        .booking-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: #F1E8DA;
          color: #7C5C38;
          border-radius: 99px;
          padding: 6px 16px;
          font-size: 0.8rem;
          font-weight: 600;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          margin-bottom: 14px;
        }

        .booking-badge-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #A67C52;
          box-shadow: 0 0 0 3px rgba(166, 124, 82, 0.2);
        }

        .booking-title {
          font-family: Fraunces, Georgia, serif;
          font-size: clamp(2.1rem, 4.5vw, 3.2rem);
          font-weight: 400;
          color: #241A13;
          margin: 0 0 12px;
          line-height: 1.15;
          letter-spacing: -0.02em;
        }

        .booking-title .italic-accent {
          font-style: italic;
          color: #7C5C38;
        }

        .booking-subtitle {
          color: #6A5E52;
          max-width: 620px;
          margin: 0 auto 22px;
          font-size: 1rem;
          line-height: 1.6;
        }

        .trust-pills {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          flex-wrap: wrap;
        }

        .trust-pill {
          background: #FFFFFF;
          border: 1px solid #E6DDD0;
          border-radius: 99px;
          padding: 7px 15px;
          font-size: 0.83rem;
          font-weight: 500;
          color: #3A2B1D;
          box-shadow: 0 2px 8px rgba(36, 26, 19, 0.03);
        }

        .bk-card {
          background: #FFFFFF;
          border-radius: 24px;
          border: 1px solid #E6DDD0;
          box-shadow: 0 20px 48px -14px rgba(36, 26, 19, 0.09);
          overflow: hidden;
        }

        .bk-head {
          background: linear-gradient(135deg, #241A13 0%, #3A2B1D 100%);
          color: #FAF7F2;
          padding: 16px 24px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          font-size: 0.9rem;
        }

        .bk-head-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: rgba(255, 255, 255, 0.12);
          border: 1px solid rgba(255, 255, 255, 0.2);
          padding: 4px 12px;
          border-radius: 99px;
          font-size: 0.75rem;
          color: #F0E2C8;
        }

        .live-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #4ADE80;
          box-shadow: 0 0 8px #4ADE80;
        }

        .bk-form {
          padding: 28px;
          display: flex;
          flex-direction: column;
          gap: 24px;
        }

        .bk-step-title {
          font-family: Fraunces, Georgia, serif;
          font-size: 1.2rem;
          font-weight: 400;
          color: #241A13;
          margin: 0 0 12px;
        }

        .bk-step-num {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: #F1E8DA;
          color: #7C5C38;
          font-family: "DM Sans", system-ui, sans-serif;
          font-size: 0.78rem;
          font-weight: 700;
          margin-right: 8px;
        }

        .bk-cats {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          margin-bottom: 12px;
        }

        .bk-cat {
          border: 1px solid #E6DDD0;
          background: #FAF7F2;
          color: #5C4F41;
          border-radius: 99px;
          padding: 6px 14px;
          font-size: 0.82rem;
          font-weight: 600;
          cursor: pointer;
        }

        .bk-cat.active {
          background: #241A13;
          color: #FFFFFF;
          border-color: #241A13;
        }

        .bk-services-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
          gap: 10px;
          max-height: 310px;
          overflow-y: auto;
          padding-right: 4px;
        }

        .bk-svc {
          text-align: left;
          background: #FFFFFF;
          border: 1.5px solid #E6DDD0;
          border-radius: 14px;
          padding: 12px 14px;
          cursor: pointer;
          transition: border-color 0.2s ease, background 0.2s ease;
        }

        .bk-svc:hover {
          border-color: #A67C52;
        }

        .bk-svc.active {
          border-color: #241A13;
          background: #FBF3E7;
        }

        .bk-svc-name {
          font-weight: 600;
          font-size: 0.92rem;
          color: #241A13;
          margin-bottom: 4px;
        }

        .bk-svc-meta {
          font-size: 0.82rem;
          color: #7C5C38;
          font-weight: 600;
        }

        .bk-field {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .bk-field label {
          font-size: 0.83rem;
          font-weight: 600;
          color: #4A3B2C;
        }

        .bk-field input,
        .bk-field textarea {
          padding: 12px 14px;
          border: 1px solid #E6DDD0;
          border-radius: 10px;
          font-family: inherit;
          font-size: 0.95rem;
          outline: none;
          background: #FFFFFF;
          color: #2B2016;
        }

        .bk-field input:focus,
        .bk-field textarea:focus {
          border-color: #A67C52;
        }

        .bk-grid-2 {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 14px;
        }

        .bk-slots {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(98px, 1fr));
          gap: 8px;
          margin-top: 10px;
        }

        .bk-slot {
          padding: 10px 6px;
          border-radius: 10px;
          border: 1px solid #E6DDD0;
          background: #FFFFFF;
          font-size: 0.86rem;
          font-weight: 500;
          cursor: pointer;
          color: #2B2016;
        }

        .bk-slot.active {
          background: #241A13;
          color: #FFFFFF;
          border-color: #241A13;
        }

        .bk-slot.taken {
          opacity: 0.4;
          text-decoration: line-through;
          cursor: not-allowed;
        }

        .bk-warning {
          background: #FFF4E5;
          border: 1px solid #F0D9A8;
          border-radius: 10px;
          padding: 12px 14px;
          font-size: 0.88rem;
          color: #7C5C38;
          margin-top: 10px;
        }

        .bk-error {
          background: #FFF0F0;
          border: 1px solid #FFD4D4;
          border-radius: 10px;
          padding: 12px 14px;
          color: #B42318;
          font-size: 0.9rem;
        }

        .bk-summary {
          background: #FBF3E7;
          border: 1px solid #E6D3B3;
          border-radius: 14px;
          padding: 14px 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
          font-size: 0.9rem;
        }

        .bk-submit {
          background: #241A13;
          color: #FFFFFF;
          border: none;
          padding: 15px 28px;
          border-radius: 99px;
          font-weight: 600;
          font-size: 0.96rem;
          cursor: pointer;
          font-family: inherit;
        }

        .bk-submit:hover {
          background: #3A2B1D;
        }

        .bk-submit:disabled {
          background: #CFC5BA;
          cursor: not-allowed;
        }

        .bk-online-note {
          text-align: center;
          font-size: 0.86rem;
          color: #6A5E52;
          margin: -8px 0 0;
        }

        .bk-online-note button {
          background: none;
          border: none;
          color: #7C5C38;
          font-weight: 600;
          text-decoration: underline;
          cursor: pointer;
          font-family: inherit;
          font-size: inherit;
          padding: 0;
        }

        .booking-info-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
          gap: 20px;
          margin-top: 40px;
        }

        .info-card {
          background: #FFFFFF;
          border: 1px solid #E6DDD0;
          border-radius: 20px;
          padding: 24px;
        }

        .info-icon {
          width: 42px;
          height: 42px;
          border-radius: 12px;
          background: #F1E8DA;
          color: #7C5C38;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.2rem;
          margin-bottom: 12px;
        }

        .info-card h4 {
          font-family: Fraunces, Georgia, serif;
          font-size: 1.1rem;
          color: #241A13;
          margin: 0 0 8px;
        }

        .info-card p {
          font-size: 0.88rem;
          color: #6A5E52;
          line-height: 1.6;
          margin: 0;
        }

        .info-cta-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          margin-top: 14px;
          background: #F1E8DA;
          color: #7C5C38;
          border: none;
          padding: 8px 16px;
          border-radius: 99px;
          font-size: 0.82rem;
          font-weight: 600;
          cursor: pointer;
        }

        .info-cta-btn:hover {
          background: #A67C52;
          color: #FFFFFF;
        }

        @media (max-width: 700px) {
          .booking-page-wrapper {
            padding: 100px 14px 50px;
          }
          .bk-form {
            padding: 20px 16px;
          }
          .bk-grid-2 {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <div className="booking-container">
        <div className="booking-hero">
          <div className="booking-badge">
            <span className="booking-badge-dot" />
            Online Reservation Portal
          </div>
          <h1 className="booking-title">
            Reserve Your Spa Visit <span className="italic-accent">Online</span>
          </h1>
          <p className="booking-subtitle">
            Choose your facial, body treatment, or massage and pick a time with Puja or Sia. Confirmation goes straight to your email.
          </p>

          <div className="trust-pills">
            <span className="trust-pill">⭐ 5.0 Rated Evanston Spa</span>
            <span className="trust-pill">🔒 Real-Time Availability</span>
            <span className="trust-pill">↩️ Cancel/Reschedule 24h Prior</span>
            <span className="trust-pill">📍 1567 Sherman Ave, Evanston</span>
          </div>
        </div>

        <div className="bk-card">
          <div className="bk-head">
            <span>🌿 Kaya Holistic Spa — In-Person Appointment</span>
            <span className="bk-head-badge">
              <span className="live-dot" />
              Instant Confirmation
            </span>
          </div>

          <form className="bk-form" onSubmit={handleSubmit}>
            <div>
              <h2 className="bk-step-title">
                <span className="bk-step-num">1</span>Choose a Service
              </h2>
              {servicesLoading ? (
                <p style={{ color: '#8A7D6E', margin: 0 }}>Loading services…</p>
              ) : (
                <>
                  <div className="bk-cats">
                    {categories.map((cat) => (
                      <button
                        type="button"
                        key={cat}
                        className={`bk-cat ${category === cat ? 'active' : ''}`}
                        onClick={() => setCategory(cat)}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                  <div className="bk-services-grid">
                    {filteredServices.map((svc) => (
                      <button
                        type="button"
                        key={svc.id}
                        className={`bk-svc ${serviceId === svc.id ? 'active' : ''}`}
                        onClick={() => handleServiceSelect(svc)}
                      >
                        <div className="bk-svc-name">{svc.name}</div>
                        <div className="bk-svc-meta">
                          ${svc.price} · {svc.duration} mins
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div>
              <h2 className="bk-step-title">
                <span className="bk-step-num">2</span>Pick a Date & Time
              </h2>
              <div className="bk-field" style={{ maxWidth: 280 }}>
                <label htmlFor="booking-date">Date (Central Time)</label>
                <input
                  id="booking-date"
                  type="date"
                  min={today}
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  required
                />
              </div>

              {closedMsg ? (
                <div className="bk-warning">{closedMsg}. Please pick another date.</div>
              ) : selectedDate ? (
                <>
                  {staff && (
                    <StaffProfileCard name={staff} eyebrow="Your appointment on this day is with" compact />
                  )}
                  <div className="bk-field" style={{ marginTop: 14 }}>
                    <label>
                      Available Times {slotsLoading ? '— loading…' : ''}
                    </label>
                    <div className="bk-slots">
                      {slots.map((s) => (
                        <button
                          type="button"
                          key={s.time}
                          disabled={!s.available}
                          className={`bk-slot ${selectedTime === s.time ? 'active' : ''} ${!s.available ? 'taken' : ''}`}
                          onClick={() => setSelectedTime(s.time)}
                        >
                          {s.time}
                        </button>
                      ))}
                    </div>
                    {!slotsLoading && slots.length === 0 && !error && (
                      <div className="bk-warning">No times available on this date. Please pick another day.</div>
                    )}
                  </div>
                </>
              ) : null}
            </div>

            <div>
              <h2 className="bk-step-title">
                <span className="bk-step-num">3</span>Your Details
              </h2>
              <div className="bk-grid-2">
                <div className="bk-field">
                  <label htmlFor="booking-name">Full Name</label>
                  <input
                    id="booking-name"
                    type="text"
                    name="name"
                    placeholder="Sarah Jenkins"
                    value={details.name}
                    onChange={handleInputChange}
                    required
                  />
                </div>
                <div className="bk-field">
                  <label htmlFor="booking-phone">Phone Number</label>
                  <input
                    id="booking-phone"
                    type="tel"
                    name="phone"
                    placeholder="847-571-1910"
                    value={details.phone}
                    onChange={handleInputChange}
                    required
                  />
                </div>
              </div>
              <div className="bk-field" style={{ marginTop: 14 }}>
                <label htmlFor="booking-email">Email Address</label>
                <input
                  id="booking-email"
                  type="email"
                  name="email"
                  placeholder="sarah@example.com"
                  value={details.email}
                  onChange={handleInputChange}
                  required
                />
              </div>
              <div className="bk-field" style={{ marginTop: 14 }}>
                <label htmlFor="booking-note">Notes / Allergies (optional)</label>
                <textarea
                  id="booking-note"
                  rows="3"
                  name="note"
                  placeholder="Any skin concerns, allergies, or requests…"
                  value={details.note}
                  onChange={handleInputChange}
                />
              </div>
            </div>

            {chosenService && (
              <div className="bk-summary">
                <div>
                  <strong>{chosenService.name}</strong>
                  <div style={{ color: '#6A5E52', fontSize: '0.84rem' }}>
                    {chosenService.duration} mins
                    {selectedDate ? ` · ${selectedDate}` : ''}
                    {selectedTime ? ` at ${selectedTime}` : ''}
                  </div>
                </div>
                <strong style={{ fontSize: '1.1rem', color: '#7C5C38' }}>
                  ${chosenService.price}
                </strong>
              </div>
            )}

            {error && <div className="bk-error" role="alert">{error}</div>}

            <button className="bk-submit" type="submit" disabled={submitting || !!closedMsg}>
              {submitting ? 'Confirming booking…' : 'Confirm Appointment'}
            </button>

            <p className="bk-online-note">
              Looking for a 30-minute video call instead?{' '}
              <button type="button" onClick={() => navigate('/online-consultation')}>
                Book an Online Consultation
              </button>
            </p>
          </form>
        </div>

        <div style={{ margin: '44px 0 8px' }}>
          <StaffCards
            title="Meet your estheticians"
            sub="Both are licensed. Here is who we have and when they are in the studio."
          />
        </div>

        <div className="booking-info-grid">
          <div className="info-card">
            <div className="info-icon">📍</div>
            <h4>Location & Hours</h4>
            <p>
              <strong>Kaya Holistic Spa</strong><br />
              1567 Sherman Avenue, Evanston, IL 60201<br />
              Mon – Sat: 10:00 AM – 6:00 PM<br />
              Direct Line: (847) 571-1910
            </p>
          </div>

          <div className="info-card">
            <div className="info-icon">💬</div>
            <h4>Not Sure Which Service to Pick?</h4>
            <p>
              Take our 2-minute personalized Skin Quiz or chat directly with Puja to get a recommended treatment plan before booking.
            </p>
            <button className="info-cta-btn" onClick={() => navigate('/quiz')}>
              Take Skin Quiz →
            </button>
          </div>

          <div className="info-card">
            <div className="info-icon">✨</div>
            <h4>Booking & Cancellation Policy</h4>
            <p>
              A major credit card is required to confirm your reservation. A minimum of 24 hours&apos; notice is required to cancel or reschedule to avoid extra charges.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Booking;
