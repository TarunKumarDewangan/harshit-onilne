import { useCallback, useEffect, useRef, useState } from 'react';
import { Container, Card, Form, Row, Col, Button, ButtonGroup, Table, Badge, Spinner, Alert } from 'react-bootstrap';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../services/apiClient';
import { expandDate, expandRegistration, flipDate } from '../utils/shorthand';

const TYPES = [
  { value: 'LMV', label: 'LMV (Car)' },
  { value: 'MCWG', label: 'MCWG (Bike)' },
];

const DATE_FIELDS = [
  { key: 'insurance_upto', label: 'Insurance Upto' },
  { key: 'pucc_upto', label: 'PUCC Upto' },
  { key: 'fitness_upto', label: 'Fitness / RC Upto' },
  { key: 'tax_upto', label: 'Tax Upto' },
];

const FIELDS = [
  { key: 'registration_no', label: 'Vehicle No *', placeholder: 'AB1234', upper: true, maxLength: 20 },
  { key: 'owner_name', label: 'Owner Name *', upper: true, maxLength: 255 },
  { key: 'mobile', label: 'Mobile *', digits: true, maxLength: 10 },
  { key: 'make_model', label: 'Make & Model', upper: true, maxLength: 150 },
  ...DATE_FIELDS.map((f) => ({ ...f, date: true, placeholder: '150327 / 1y / 6m', maxLength: 10 })),
  { key: 'chassis_no', label: 'Chassis No', upper: true, maxLength: 150 },
  { key: 'engine_no', label: 'Engine No', upper: true, maxLength: 150 },
  { key: 'remarks', label: 'Remarks', maxLength: 255 },
];

const EMPTY = Object.fromEntries(FIELDS.map((f) => [f.key, '']));

// Expands short forms. Returns null when a date cannot be understood.
const expandField = (field, value) => {
  if (field.key === 'registration_no') return expandRegistration(value);
  if (field.date) return expandDate(value);
  return value.trim();
};

function ExpiryCell({ value }) {
  if (!value) return <td>-</td>;
  const [y, m, d] = value.split('-').map(Number);
  const now = new Date();
  const days = Math.round((new Date(y, m - 1, d) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
  const color = days < 0 ? 'text-danger fw-bold' : days <= 30 ? 'text-warning-emphasis fw-bold' : '';
  return <td className={`text-nowrap ${color}`}>{flipDate(value)}{days < 0 && <div className="small">Expired</div>}</td>;
}

export default function QuickEntryPage() {
  const [searchParams] = useSearchParams(); // Expiry Report opens this page with ?search=<vehicle no>
  const [type, setType] = useState('LMV');
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const [filterType, setFilterType] = useState('');
  const [due, setDue] = useState('');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const inputs = useRef({});
  const requestId = useRef(0);
  const focusField = (key) => inputs.current[key]?.focus();

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setLoadError('');
    try {
      const { data } = await api.get('/quick-vehicles', {
        params: { type: filterType || undefined, due: due || undefined, search: search.trim() || undefined, page },
      });
      if (id !== requestId.current) return; // a newer request has replaced this one
      if (page > data.last_page) {
        setPage(data.last_page);
        return;
      }
      setItems(data.data);
      setMeta(data);
    } catch (err) {
      if (id !== requestId.current) return;
      setLoadError(err?.response?.data?.message || 'Failed to load entries.');
      setItems([]);
      setMeta(null);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [filterType, due, search, page]);

  useEffect(() => {
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
  }, [load]);

  const resetForm = () => {
    // Focus first: it blurs the current field, whose handler would otherwise put the old value back
    focusField('registration_no');
    setForm(EMPTY);
    setErrors({});
    setEditingId(null);
  };

  const handleChange = (field, raw) => {
    let value = raw;
    if (field.upper) value = value.toUpperCase();
    if (field.digits) value = value.replace(/\D/g, '');
    setForm((prev) => ({ ...prev, [field.key]: value }));
    setErrors((prev) => ({ ...prev, [field.key]: undefined }));
  };

  const handleBlur = (field) => {
    const value = expandField(field, form[field.key]);
    if (value === null) setErrors((prev) => ({ ...prev, [field.key]: 'Invalid date' }));
    else setForm((prev) => ({ ...prev, [field.key]: value }));
  };

  const save = async () => {
    if (saving) return;
    const expanded = {};
    const found = {};
    FIELDS.forEach((field) => {
      const value = expandField(field, form[field.key]);
      if (value === null) found[field.key] = 'Invalid date';
      else expanded[field.key] = value;
    });
    if (!expanded.registration_no) found.registration_no = 'Required';
    if (!expanded.owner_name) found.owner_name = 'Required';
    if (!/^\d{10}$/.test(expanded.mobile)) found.mobile = '10 digits required';

    const showErrors = (errs) => {
      setErrors(errs);
      const first = FIELDS.find((f) => errs[f.key]);
      if (first) focusField(first.key);
    };
    if (Object.keys(found).length) {
      showErrors(found);
      return;
    }

    const payload = { ...expanded, type };
    DATE_FIELDS.forEach(({ key }) => { payload[key] = flipDate(expanded[key]) || null; });

    setSaving(true);
    try {
      if (editingId) await api.put(`/quick-vehicles/${editingId}`, payload);
      else await api.post('/quick-vehicles', payload);
      toast.success(`${payload.registration_no} ${editingId ? 'updated' : 'saved'}`);
      resetForm();
      if (page === 1 || editingId) load();
      else setPage(1);
    } catch (err) {
      const fieldErrors = err?.response?.data?.errors;
      if (fieldErrors) showErrors(Object.fromEntries(Object.entries(fieldErrors).map(([k, v]) => [k, v[0]])));
      toast.error(err?.response?.data?.message || 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  // Enter = next field (save on the last one), Ctrl+Enter = save, F2 = switch LMV/MCWG
  const handleKeyDown = (e) => {
    if (e.key === 'F2') {
      e.preventDefault();
      setType((t) => (t === 'LMV' ? 'MCWG' : 'LMV'));
      return;
    }
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
    e.preventDefault();
    const next = FIELDS[FIELDS.findIndex((f) => f.key === e.target.name) + 1];
    if (e.ctrlKey || !next) save();
    else focusField(next.key);
  };

  const startEdit = (item) => {
    focusField('registration_no'); // before setForm, see resetForm
    setEditingId(item.id);
    setType(item.type);
    setErrors({});
    setForm(Object.fromEntries(FIELDS.map((f) => [f.key, f.date ? flipDate(item[f.key]) : item[f.key] || ''])));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remove = async (item) => {
    if (!window.confirm(`Delete ${item.registration_no}?`)) return;
    try {
      await api.delete(`/quick-vehicles/${item.id}`);
      toast.success('Entry deleted.');
      if (editingId === item.id) resetForm();
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to delete.');
    }
  };

  const changeFilter = (setter) => (value) => { setPage(1); setter(value); };

  return (
    <Container fluid className="py-3">
      <h3 className="mb-3 fw-bold">Quick Entry - LMV / Bike</h3>

      <Card className={`shadow-sm mb-4 ${editingId ? 'border-warning' : ''}`}>
        <Card.Body>
          <Form onSubmit={(e) => { e.preventDefault(); save(); }} onKeyDown={handleKeyDown} autoComplete="off">
            <div className="d-flex flex-wrap align-items-center gap-3 mb-3">
              <ButtonGroup aria-label="Vehicle type">
                {TYPES.map((t) => (
                  <Button
                    key={t.value}
                    variant={type === t.value ? 'primary' : 'outline-primary'}
                    aria-pressed={type === t.value}
                    onClick={() => { setType(t.value); focusField('registration_no'); }}
                  >
                    {t.label}
                  </Button>
                ))}
              </ButtonGroup>
              {editingId && <Badge bg="warning" text="dark">Editing</Badge>}
              <span className="small text-muted">
                <b>Enter</b> next field &middot; <b>Ctrl+Enter</b> save &middot; <b>F2</b> LMV/Bike &middot;{' '}
                AB1234 = CG05AB1234 &middot; 4AB1234 = CG04AB1234 &middot; 150327 = 15-03-2027 &middot; 1y / 6m = from today
              </span>
            </div>
            <Row className="g-2">
              {FIELDS.map((field) => (
                <Col key={field.key} xs={6} md={3} xl={2}>
                  <Form.Group controlId={`quick-${field.key}`}>
                    <Form.Label className="small text-muted mb-1">{field.label}</Form.Label>
                    <Form.Control
                      ref={(el) => { inputs.current[field.key] = el; }}
                      name={field.key}
                      value={form[field.key]}
                      placeholder={field.placeholder}
                      maxLength={field.maxLength}
                      inputMode={field.digits ? 'numeric' : undefined}
                      autoFocus={field.key === 'registration_no'}
                      isInvalid={!!errors[field.key]}
                      onChange={(e) => handleChange(field, e.target.value)}
                      onBlur={() => handleBlur(field)}
                    />
                    <Form.Control.Feedback type="invalid">{errors[field.key]}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
              ))}
              <Col xs={12} md={3} xl={2} className="d-flex align-items-end gap-2">
                <Button type="submit" variant="success" className="flex-grow-1" disabled={saving}>
                  {saving ? 'Saving...' : editingId ? 'Update' : 'Save'}
                </Button>
                <Button variant="outline-secondary" disabled={saving} onClick={resetForm}>
                  {editingId ? 'Cancel' : 'Clear'}
                </Button>
              </Col>
            </Row>
          </Form>
        </Card.Body>
      </Card>

      <Row className="g-2 mb-3">
        <Col xs={6} md={2}>
          <Form.Select aria-label="Filter by type" value={filterType} onChange={(e) => changeFilter(setFilterType)(e.target.value)}>
            <option value="">LMV + Bike</option>
            {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </Form.Select>
        </Col>
        <Col xs={6} md={3}>
          <Form.Select aria-label="Filter by expiry" value={due} onChange={(e) => changeFilter(setDue)(e.target.value)}>
            <option value="">All Expiry</option>
            <option value="soon">Expiring in 30 days</option>
            <option value="expired">Expired</option>
          </Form.Select>
        </Col>
        <Col md={7}>
          <Form.Control
            aria-label="Search entries"
            placeholder="Search vehicle no, name, mobile, model, chassis, engine"
            value={search}
            onChange={(e) => changeFilter(setSearch)(e.target.value)}
          />
        </Col>
      </Row>

      {loadError && <Alert variant="danger">{loadError}</Alert>}

      <div className="table-responsive">
        <Table bordered hover size="sm" className="align-middle">
          <thead>
            <tr>
              <th>#</th><th>Type</th><th>Vehicle No</th><th>Owner</th><th>Mobile</th><th>Make & Model</th>
              <th>Insurance</th><th>PUCC</th><th>Fitness / RC</th><th>Tax</th><th>Chassis / Engine</th><th>Remarks</th><th>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading && items.length === 0 && (
              <tr><td colSpan={13} className="text-center py-4"><Spinner animation="border" size="sm" /> Loading...</td></tr>
            )}
            {!loading && !loadError && items.length === 0 && (
              <tr><td colSpan={13} className="text-center py-4 text-muted">No entries found.</td></tr>
            )}
            {items.map((item, i) => (
              <tr key={item.id} className={editingId === item.id ? 'table-warning' : ''}>
                <td>{(meta?.from ?? 1) + i}</td>
                <td><Badge bg={item.type === 'LMV' ? 'primary' : 'success'}>{item.type}</Badge></td>
                <td className="fw-semibold">{item.registration_no}</td>
                <td>{item.owner_name}</td>
                <td>{item.mobile}</td>
                <td>{item.make_model || '-'}</td>
                {DATE_FIELDS.map((f) => <ExpiryCell key={f.key} value={item[f.key]} />)}
                <td className="small">
                  {item.chassis_no || item.engine_no
                    ? <><div>{item.chassis_no || '-'}</div><div>{item.engine_no || '-'}</div></>
                    : '-'}
                </td>
                <td>{item.remarks || '-'}</td>
                <td className="text-nowrap">
                  <Button size="sm" variant="outline-primary" className="me-1" disabled={saving} onClick={() => startEdit(item)}>Edit</Button>
                  <Button size="sm" variant="outline-danger" disabled={saving} onClick={() => remove(item)}>Delete</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>

      {meta && meta.total > 0 && (
        <div className="d-flex justify-content-between align-items-center">
          <span className="small text-muted">Showing {meta.from}-{meta.to} of {meta.total}</span>
          <div className="d-flex gap-2">
            <Button size="sm" variant="outline-secondary" disabled={loading || page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button size="sm" variant="outline-secondary" disabled={loading || page >= meta.last_page} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </div>
      )}
    </Container>
  );
}
