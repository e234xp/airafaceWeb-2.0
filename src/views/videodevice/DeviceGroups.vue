<template>
  <div>
    <CRow>
      <CCol sm="12">
        <ListForm
          :on-add="onAdd"
          :on-delete="onDelete"
          :on-modify="onModify"
          :on-check="onCheck"
          :on-get-items="onGetItems"
        />
      </CCol>
    </CRow>
  </div>
</template>

<script>
import ListForm from '@/modules/videodevice/videodevicegrouplist/ListForm.vue';
import TableObserver from '@/utils/TableObserver.vue';

export default {
  name: 'VideoDeviceGroups',
  mixins: [TableObserver],
  components: { ListForm },
  methods: {
    async onGetItems() {
      return this.getItems(0, 3000);
    },

    async getItems(shift, sliceSize) {
      const ret = await this.$globalFindVideoDeviceGroups('', shift, sliceSize);
      const {
        data: { result: dataList },
        error,
      } = ret;

      if (error) {
        this.$fire({
          title: this.$t('NetworkLoss'),
          text: '',
          type: 'error',
          timer: 3000,
          confirmButtonColor: '#20a8d8',
        });
      }

      return dataList;
    },

    // 新增
    onAdd() {
      this.$router.push({
        name: 'AddVideoDeviceGroups',
        params: {
          value_returnRoutePath: 'DeviceGroups',
          value_returnRouteName: this.$t('Return'),
        },
      });
    },

    // 修改
    async onModify(item) {
      this.$router.push({
        name: 'ModifyVideoDeviceGroups',
        params: {
          value_returnRoutePath: 'DeviceGroups',
          value_returnRouteName: this.$t('Return'),
          item,
        },
      });
    },

    // 檢視（預設群組不能編輯，只能檢視）
    onCheck(item) {
      this.$router.push({
        name: 'CheckVideoDeviceGroups',
        params: {
          value_returnRoutePath: 'DeviceGroups',
          value_returnRouteName: this.$t('Return'),
          item,
        },
      });
    },

    // 刪除
    onDelete(items, cb) {
      if (!items || !Array.isArray(items)) return;

      const uuidListToDel = items.map(({ uuid }) => uuid);
      this.$confirm('', this.$t('ConfirmToDelete'), {
        confirmButtonText: this.$t('Confirm'),
        cancelButtonText: this.$t('Cancel'),
        confirmButtonColor: '#20a8d8',
        cancelButtonColor: '#f86c6b',
      })
        .then(() => {
          this.deleteVideoDeviceGroups(uuidListToDel, cb);
        })
        .catch(() => {
          if (cb) cb(false);
        });
    },

    async deleteVideoDeviceGroups(uuid, cb) {
      const ret = await this.$globalRemoveVideoDeviceGroups(uuid);
      const { error } = ret;

      if (error) {
        if (cb) cb(false);
        this.$fire({
          text: this.$t('OperationFailed'),
          type: 'error',
          timer: 3000,
          confirmButtonColor: '#20a8d8',
          confirmButtonText: this.$t('OK'),
        });
        return;
      }
      if (cb) cb(true);
    },
  },
};
</script>
