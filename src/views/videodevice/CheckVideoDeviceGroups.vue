<template>
  <div>
    <CCol sm="12">
      <div class="h1">
        {{ $t('VideoDevicesGroup') }}
      </div>
      <div class="h3">
        {{ value_groupName }}
      </div>
    </CCol>
    <div style="height: 20px" />
    <CCol sm="12">
      <CInput
        v-model.lazy="value_searchingFilter"
        size="lg"
        :placeholder="$t('Search')"
      >
        <template #prepend-content>
          <CIcon name="cil-search" />
        </template>
      </CInput>
    </CCol>
    <CCol sm="12">
      <CCard>
        <CCardBody>
          <vxe-table
            :data="value_itemsToShow"
            stripe
            show-header-overflow
            :cell-style="cellStyle"
            :header-cell-style="headerCellStyle"
            empty-text=" "
          >
            <vxe-table-column
              show-overflow
              field="deviceType"
              :title="$t('DeviceType')"
              sortable
              min-width="40%"
              align="left"
            />
            <vxe-table-column
              show-overflow
              field="name"
              :title="$t('DeviceName')"
              sortable
              min-width="60%"
              align="left"
            />
          </vxe-table>
          <vxe-pager
            :layouts="['PrevJump', 'PrevPage', 'Number', 'NextPage', 'NextJump', 'FullJump', 'Total']"
            :current-page="value_tablePage.currentPage"
            :page-size="value_tablePage.pageSize"
            :total="value_tablePage.totalResult"
            @page-change="handlePageChange"
          />
        </CCardBody>
      </CCard>
    </CCol>
    <CCol sm="12">
      <div class="row justify-content-center mb-4">
        <CButton
          class="btn btn-primary"
          size="lg"
          style="width: 150px"
          @click="clickOnReturn"
        >
          {{ value_returnRouteName || $t('Return') }}
        </CButton>
      </div>
    </CCol>
  </div>
</template>

<script>
// 影像設備群組的唯讀檢視頁：列出群組裡的攝影機與平板，不能修改。
// 預設群組（All Cameras、All Tablets）不能編輯，列表上改顯示「檢視」按鈕導到這裡，與人員群組的 CheckGroup 對應。
export default {
  name: 'CheckVideoDeviceGroups',
  data() {
    const item = this.$route.params.item || {};
    return {
      value_returnRoutePath: this.$route.params.value_returnRoutePath || '',
      value_returnRouteName: this.$route.params.value_returnRouteName || '',

      value_groupName: item.name || '',
      value_cameraUuidList: item.camera_uuid_list || [],
      value_tabletUuidList: item.tablet_uuid_list || [],

      value_allItems: [],
      value_itemsToShow: [],
      value_searchingFilter: '',
      value_tablePage: {
        currentPage: 1,
        pageSize: 10,
        totalResult: 0,
      },
    };
  },
  watch: {
    value_searchingFilter() {
      this.value_tablePage.currentPage = 1;
      this.updateData();
    },
  },
  created() {
    // 直接重新整理這頁時沒有路由參數，回到群組列表
    if (!this.$route.params.item) this.$router.push({ name: 'DeviceGroups' });
  },
  async mounted() {
    await this.loadDevices();
    this.updateData();
  },
  methods: {
    headerCellStyle() {
      return 'fontSize: 16px';
    },
    cellStyle() {
      return 'fontSize: 16px;';
    },
    // 抓全部攝影機與平板，只留下這個群組裡的
    async loadDevices() {
      const [cameraRet, tabletRet] = await Promise.all([
        this.$globalFindCameras('', 0, 1000),
        this.$globalGetTabletList('', 0, 1000),
      ]);

      if (cameraRet.error || tabletRet.error) {
        this.$fire({
          title: this.$t('NetworkLoss'),
          text: '',
          type: 'error',
          timer: 3000,
          confirmButtonColor: '#20a8d8',
        });
      }

      const allCameras = (cameraRet.data && cameraRet.data.list) || [];
      const allTablets = (tabletRet.data && tabletRet.data.data_list) || [];

      const cameras = allCameras
        .filter((camera) => this.value_cameraUuidList.includes(camera.uuid))
        .map((camera) => ({ ...camera, deviceType: this.$t('Camera') }));
      const tablets = allTablets
        .filter((tablet) => this.value_tabletUuidList.includes(tablet.uuid))
        .map((tablet) => ({ ...tablet, deviceType: this.$t('Tablet') }));

      this.value_allItems = cameras.concat(tablets);
    },
    updateData() {
      const filter = this.value_searchingFilter.toLowerCase();
      const filteredItems = filter.length === 0
        ? this.value_allItems
        : this.value_allItems.filter((item) => (item.name || '').toLowerCase().indexOf(filter) > -1);

      this.value_tablePage.totalResult = filteredItems.length;
      this.value_itemsToShow = filteredItems.slice(
        (this.value_tablePage.currentPage - 1) * this.value_tablePage.pageSize,
        this.value_tablePage.currentPage * this.value_tablePage.pageSize,
      );
    },
    handlePageChange({ currentPage, pageSize }) {
      this.value_tablePage.currentPage = currentPage;
      this.value_tablePage.pageSize = pageSize;
      this.updateData();
    },
    clickOnReturn() {
      this.$router.push({ name: this.value_returnRoutePath || 'DeviceGroups' });
    },
  },
};
</script>
