import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { api } from '@/app/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import Table from '@/components/ui/Table';
import Spinner from '@/components/ui/Spinner';

// ── Attendance Settings API ───────────────────────────────
const attendanceSettingsApi = api.injectEndpoints({
  endpoints: (b) => ({
    getNetworks: b.query<any[], void>({ query: () => '/attendance/networks', transformResponse: (r: any) => r.data, providesTags: ['Attendance'] }),
    createNetwork: b.mutation<any, any>({ query: (body) => ({ url: '/attendance/networks', method: 'POST', body }), invalidatesTags: ['Attendance'] }),
    updateNetwork: b.mutation<any, { id: string; data: any }>({ query: ({ id, data }) => ({ url: `/attendance/networks/${id}`, method: 'PATCH', body: data }), invalidatesTags: ['Attendance'] }),
    deleteNetwork: b.mutation<any, string>({ query: (id) => ({ url: `/attendance/networks/${id}`, method: 'DELETE' }), invalidatesTags: ['Attendance'] }),

    getLocations: b.query<any[], void>({ query: () => '/attendance/locations', transformResponse: (r: any) => r.data, providesTags: ['Attendance'] }),
    createLocation: b.mutation<any, any>({ query: (body) => ({ url: '/attendance/locations', method: 'POST', body }), invalidatesTags: ['Attendance'] }),
    updateLocation: b.mutation<any, { id: string; data: any }>({ query: ({ id, data }) => ({ url: `/attendance/locations/${id}`, method: 'PATCH', body: data }), invalidatesTags: ['Attendance'] }),
    deleteLocation: b.mutation<any, string>({ query: (id) => ({ url: `/attendance/locations/${id}`, method: 'DELETE' }), invalidatesTags: ['Attendance'] }),

    getKiosks: b.query<any[], void>({ query: () => '/attendance/kiosks', transformResponse: (r: any) => r.data, providesTags: ['Attendance'] }),
    createKiosk: b.mutation<any, any>({ query: (body) => ({ url: '/attendance/kiosks', method: 'POST', body }), invalidatesTags: ['Attendance'] }),
    updateKiosk: b.mutation<any, { id: string; data: any }>({ query: ({ id, data }) => ({ url: `/attendance/kiosks/${id}`, method: 'PATCH', body: data }), invalidatesTags: ['Attendance'] }),
    deleteKiosk: b.mutation<any, string>({ query: (id) => ({ url: `/attendance/kiosks/${id}`, method: 'DELETE' }), invalidatesTags: ['Attendance'] }),
  }),
  overrideExisting: false,
});

const {
  useGetNetworksQuery, useCreateNetworkMutation, useUpdateNetworkMutation, useDeleteNetworkMutation,
  useGetLocationsQuery, useCreateLocationMutation, useUpdateLocationMutation, useDeleteLocationMutation,
  useGetKiosksQuery, useCreateKioskMutation, useUpdateKioskMutation, useDeleteKioskMutation,
} = attendanceSettingsApi;

type Tab = 'networks' | 'locations' | 'kiosks';

// ── IP Networks Tab ───────────────────────────────────────
function NetworksTab() {
  const [modal, setModal] = useState(false);
  const [editItem, setEditItem] = useState<any | null>(null);
  const { data: networks, isLoading } = useGetNetworksQuery();
  const [createNetwork, { isLoading: creating }] = useCreateNetworkMutation();
  const [updateNetwork, { isLoading: updating }] = useUpdateNetworkMutation();
  const [deleteNetwork] = useDeleteNetworkMutation();
  const form = useForm({ defaultValues: { label: '', ipRangeStart: '', ipRangeEnd: '' } });
  const editForm = useForm({ defaultValues: { label: '', ipRangeStart: '', ipRangeEnd: '' } });

  const onSubmit = async (data: any) => {
    try {
      await createNetwork(data).unwrap();
      toast.success('Network added');
      setModal(false);
      form.reset();
    } catch (err: any) {
      toast.error(err?.data?.message ?? 'Failed to add network');
    }
  };

  const openEdit = (item: any) => {
    editForm.reset({ label: item.label, ipRangeStart: item.ipRangeStart, ipRangeEnd: item.ipRangeEnd });
    setEditItem(item);
  };

  const onEdit = async (data: any) => {
    try {
      await updateNetwork({ id: editItem.id, data }).unwrap();
      toast.success('Network updated');
      setEditItem(null);
    } catch (err: any) {
      toast.error(err?.data?.message ?? 'Failed to update network');
    }
  };

  const columns = [
    { key: 'label', header: 'Label' },
    { key: 'ipRangeStart', header: 'IP Range Start' },
    { key: 'ipRangeEnd', header: 'IP Range End' },
    { key: 'isActive', header: 'Active', render: (r: any) => r.isActive ? 'Yes' : 'No' },
    { key: 'actions', header: '', render: (r: any) => (
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" onClick={() => openEdit(r)}>Edit</Button>
        <Button size="sm" variant="danger" onClick={() => deleteNetwork(r.id)}>Remove</Button>
      </div>
    )},
  ];

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <p className="text-sm text-gray-500">Employees on <strong>IP_WHITELIST</strong> mode can only check in from these IP ranges.</p>
        <Button size="sm" onClick={() => setModal(true)}>+ Add Network</Button>
      </div>
      {isLoading ? <Spinner /> : <Table columns={columns} data={networks ?? []} />}

      <Modal open={modal} onClose={() => setModal(false)} title="Add Office Network"
        footer={<>
          <Button variant="secondary" onClick={() => setModal(false)}>Cancel</Button>
          <Button onClick={form.handleSubmit(onSubmit)} disabled={creating}>Add</Button>
        </>}>
        <form className="space-y-3">
          <Input label="Label (e.g. Head Office)" {...form.register('label')} />
          <Input label="IP Range Start (e.g. 192.168.1.1)" {...form.register('ipRangeStart')} placeholder="192.168.1.1" />
          <Input label="IP Range End (e.g. 192.168.1.254)" {...form.register('ipRangeEnd')} placeholder="192.168.1.254" />
          <p className="text-xs text-gray-400">For a single IP, set start and end to the same address.</p>
        </form>
      </Modal>

      <Modal open={!!editItem} onClose={() => setEditItem(null)} title="Edit Office Network"
        footer={<>
          <Button variant="secondary" onClick={() => setEditItem(null)}>Cancel</Button>
          <Button onClick={editForm.handleSubmit(onEdit)} disabled={updating}>Save</Button>
        </>}>
        <form className="space-y-3">
          <Input label="Label" {...editForm.register('label')} />
          <Input label="IP Range Start" {...editForm.register('ipRangeStart')} placeholder="192.168.1.1" />
          <Input label="IP Range End" {...editForm.register('ipRangeEnd')} placeholder="192.168.1.254" />
        </form>
      </Modal>
    </div>
  );
}

// ── Geo-Fence Locations Tab ───────────────────────────────
function LocationsTab() {
  const [modal, setModal] = useState(false);
  const [editItem, setEditItem] = useState<any | null>(null);
  const { data: locations, isLoading } = useGetLocationsQuery();
  const [createLocation, { isLoading: creating }] = useCreateLocationMutation();
  const [updateLocation, { isLoading: updating }] = useUpdateLocationMutation();
  const [deleteLocation] = useDeleteLocationMutation();
  const form = useForm({ defaultValues: { label: '', latitude: '', longitude: '', radiusMeters: 100 } });
  const editForm = useForm({ defaultValues: { label: '', latitude: '', longitude: '', radiusMeters: 100 } });

  const onSubmit = async (data: any) => {
    try {
      const payload = {
        ...data,
        latitude: parseFloat(data.latitude),
        longitude: parseFloat(data.longitude),
        radiusMeters: Number(data.radiusMeters),
      };
      await createLocation(payload).unwrap();
      toast.success('Location added');
      setModal(false);
      form.reset();
    } catch (err: any) {
      toast.error(err?.data?.message ?? 'Failed to add location');
    }
  };

  const openEdit = (item: any) => {
    editForm.reset({ label: item.label, latitude: String(item.latitude), longitude: String(item.longitude), radiusMeters: item.radiusMeters });
    setEditItem(item);
  };

  const onEdit = async (data: any) => {
    try {
      await updateLocation({ id: editItem.id, data: { ...data, latitude: parseFloat(data.latitude), longitude: parseFloat(data.longitude), radiusMeters: Number(data.radiusMeters) } }).unwrap();
      toast.success('Location updated');
      setEditItem(null);
    } catch (err: any) {
      toast.error(err?.data?.message ?? 'Failed to update location');
    }
  };

  const columns = [
    { key: 'label', header: 'Label' },
    { key: 'latitude', header: 'Latitude' },
    { key: 'longitude', header: 'Longitude' },
    { key: 'radiusMeters', header: 'Radius (m)' },
    { key: 'isActive', header: 'Active', render: (r: any) => r.isActive ? 'Yes' : 'No' },
    { key: 'actions', header: '', render: (r: any) => (
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" onClick={() => openEdit(r)}>Edit</Button>
        <Button size="sm" variant="danger" onClick={() => deleteLocation(r.id)}>Remove</Button>
      </div>
    )},
  ];

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <p className="text-sm text-gray-500">Employees on <strong>GEO_FENCE</strong> mode must be within the radius of a location to check in.</p>
        <Button size="sm" onClick={() => setModal(true)}>+ Add Location</Button>
      </div>
      {isLoading ? <Spinner /> : <Table columns={columns} data={locations ?? []} />}

      <Modal open={modal} onClose={() => setModal(false)} title="Add Geo-Fence Location"
        footer={<>
          <Button variant="secondary" onClick={() => setModal(false)}>Cancel</Button>
          <Button onClick={form.handleSubmit(onSubmit)} disabled={creating}>Add</Button>
        </>}>
        <form className="space-y-3">
          <Input label="Label (e.g. Main Office)" {...form.register('label')} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Latitude" {...form.register('latitude')} placeholder="12.9716" />
            <Input label="Longitude" {...form.register('longitude')} placeholder="77.5946" />
          </div>
          <Input label="Radius (meters)" type="number" {...form.register('radiusMeters', { valueAsNumber: true })} />
          <p className="text-xs text-gray-400">Tip: Open Google Maps, right-click your office → copy coordinates.</p>
        </form>
      </Modal>

      <Modal open={!!editItem} onClose={() => setEditItem(null)} title="Edit Geo-Fence Location"
        footer={<>
          <Button variant="secondary" onClick={() => setEditItem(null)}>Cancel</Button>
          <Button onClick={editForm.handleSubmit(onEdit)} disabled={updating}>Save</Button>
        </>}>
        <form className="space-y-3">
          <Input label="Label" {...editForm.register('label')} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Latitude" {...editForm.register('latitude')} placeholder="12.9716" />
            <Input label="Longitude" {...editForm.register('longitude')} placeholder="77.5946" />
          </div>
          <Input label="Radius (meters)" type="number" {...editForm.register('radiusMeters', { valueAsNumber: true })} />
        </form>
      </Modal>
    </div>
  );
}

// ── Kiosk Devices Tab ─────────────────────────────────────
function KiosksTab() {
  const [modal, setModal] = useState(false);
  const [editItem, setEditItem] = useState<any | null>(null);
  const { data: kiosks, isLoading } = useGetKiosksQuery();
  const [createKiosk, { isLoading: creating }] = useCreateKioskMutation();
  const [updateKiosk, { isLoading: updating }] = useUpdateKioskMutation();
  const [deleteKiosk] = useDeleteKioskMutation();
  const form = useForm({ defaultValues: { label: '', deviceToken: '' } });
  const editForm = useForm({ defaultValues: { label: '' } });

  const onSubmit = async (data: any) => {
    try {
      await createKiosk(data).unwrap();
      toast.success('Kiosk registered');
      setModal(false);
      form.reset();
    } catch (err: any) {
      toast.error(err?.data?.message ?? 'Failed to register kiosk');
    }
  };

  const openEdit = (item: any) => {
    editForm.reset({ label: item.label });
    setEditItem(item);
  };

  const onEdit = async (data: any) => {
    try {
      await updateKiosk({ id: editItem.id, data }).unwrap();
      toast.success('Kiosk updated');
      setEditItem(null);
    } catch (err: any) {
      toast.error(err?.data?.message ?? 'Failed to update kiosk');
    }
  };

  const columns = [
    { key: 'label', header: 'Label' },
    { key: 'deviceToken', header: 'Activation Code' },
    { key: 'boundDeviceId', header: 'Bound Device', render: (r: any) => r.sessions?.[0]?.clientLabel ?? (r.boundDeviceId ? 'Bound (no label)' : '—') },
    { key: 'lastSeenAt', header: 'Last Seen', render: (r: any) => r.lastSeenAt ? new Date(r.lastSeenAt).toLocaleString('en-IN') : '-' },
    { key: 'isActive', header: 'Active', render: (r: any) => r.isActive ? 'Yes' : 'No' },
    { key: 'actions', header: '', render: (r: any) => (
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" onClick={() => openEdit(r)}>Edit</Button>
        <Button size="sm" variant="danger" onClick={() => deleteKiosk(r.id)}>Remove</Button>
      </div>
    )},
  ];

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <p className="text-sm text-gray-500">
          Employees on <strong>KIOSK</strong> mode must use an approved shared kiosk for
          both check-in and check-out with live face verification. Open the public
          kiosk screen at <strong>/kiosk</strong> on the Android device after registering
          its one-time activation code here. After activation, the kiosk runs on a
          bound session instead of sending the raw code for each attendance request.
        </p>
        <Button size="sm" onClick={() => setModal(true)}>+ Register Kiosk</Button>
      </div>
      {isLoading ? <Spinner /> : <Table columns={columns} data={kiosks ?? []} />}

      <Modal open={modal} onClose={() => setModal(false)} title="Register Kiosk Device"
        footer={<>
          <Button variant="secondary" onClick={() => setModal(false)}>Cancel</Button>
          <Button onClick={form.handleSubmit(onSubmit)} disabled={creating}>Register</Button>
        </>}>
        <form className="space-y-3">
          <Input label="Label (e.g. Reception Tablet)" {...form.register('label')} />
          <Input label="Activation Code" {...form.register('deviceToken')} placeholder="unique-kiosk-activation-code" />
          <p className="text-xs text-gray-400">Generate a long unique activation code, register it once here, then activate the Android kiosk with the same code on the shared <code>/kiosk</code> screen. Daily employee attendance will use the kiosk session, not this code.</p>
        </form>
      </Modal>

      <Modal open={!!editItem} onClose={() => setEditItem(null)} title="Edit Kiosk"
        footer={<>
          <Button variant="secondary" onClick={() => setEditItem(null)}>Cancel</Button>
          <Button onClick={editForm.handleSubmit(onEdit)} disabled={updating}>Save</Button>
        </>}>
        <form className="space-y-3">
          <Input label="Label" {...editForm.register('label')} />
        </form>
      </Modal>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────
export default function AttendanceSettingsPage() {
  const [tab, setTab] = useState<Tab>('networks');

  const tabs: { key: Tab; label: string }[] = [
    { key: 'networks', label: 'IP Whitelist' },
    { key: 'locations', label: 'Geo-Fence' },
    { key: 'kiosks', label: 'Kiosk Devices' },
  ];

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Attendance Settings</h1>

      <div className="flex gap-4 mb-6 border-b border-gray-200">
        {tabs.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`pb-3 text-sm font-medium transition-colors ${tab === t.key ? 'border-b-2 border-[#1E3A5F] text-[#1E3A5F]' : 'text-gray-500 hover:text-gray-700'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'networks' && <NetworksTab />}
      {tab === 'locations' && <LocationsTab />}
      {tab === 'kiosks' && <KiosksTab />}
    </div>
  );
}
