<template>
  <div id="wrapper">
    <!-- 標題 -->
    <div>
      <CCol sm="12">
        <td class="h1">
          {{ disp_header }}
        </td>
      </CCol>
      <div style="height: 35px" />
    </div>
    <!-- 搜尋欄跟按鈕 -->
    <div>
      <CCol sm="12">
        <CRow>
          <div>
            <CButton
              size="lg"
              class="btn btn-primary mr-3 mb-3"
              @click="handleOnAdd()"
            >
              {{ disp_add }}
            </CButton>
          </div>
          <div>
            <CButton
              class="btn btn-danger mb-3"
              size="lg"
              @click="handleOnMultipleDelete()"
            >
              {{ disp_delete }}
            </CButton>
          </div>
          <div style="margin-left: auto">
            <CInput
              v-model.lazy="value_searchingFilter"
              style="width: 400px"
              size="lg"
              :placeholder="disp_search"
            >
              <template #prepend-content>
                <CIcon name="cil-search" />
              </template>
            </CInput>
          </div>
        </CRow>
      </CCol>
    </div>

    <CCard>
      <CCardBody>
        <div>
          <vxe-table
            :data="value_dataItemsToShow"
            stripe
            align="center"
            :cell-style="
              () => {
                return 'fontSize:18px;';
              }
            "
            :header-cell-style="
              () => {
                return 'fontSize:18px;';
              }
            "
            ref="mainTable"
            :auto-resize="true"
            keep-source
            highlight-current-row
            :edit-config="{ trigger: 'manual', mode: 'row' }"
            :checkbox-config="{ checkMethod: checkboxSelectable }"
          >
            <vxe-table-column
              type="checkbox"
              align="center"
              width="5%"
            />

            <vxe-table-column
              :show-overflow="ellipsisMode"
              field="name"
              :title="disp_group"
              sortable
              align="center"
              width="15%"
            />

            <vxe-table-column
              :show-overflow="ellipsisMode"
              field="camera_count"
              :title="disp_videoDevices"
              sortable
              width="15%"
              align="center"
            />

            <vxe-table-column
              :show-overflow="ellipsisMode"
              field="outputDevices"
              :title="disp_outputDevices"
              sortable
              width="15%"
              align="center"
            />

            <vxe-table-column
              :show-overflow="ellipsisMode"
              field="rules"
              :title="disp_rules"
              sortable
              width="15%"
              align="center"
            />

            <vxe-table-column min-width="8%">
              <template #default="{ row }">
                <div class="d-flex flex-column align-items-center">
                  <!-- 預設群組不能編輯，只顯示「檢視」（與人員群組的預設群組一致） -->
                  <vxe-button
                    v-if="isDefaultGroup(row)"
                    class="btn-in-cell btn-in-cell-warning"
                    @click="handleOnCheck(row)"
                  >
                    {{ $t('CheckInfo') }}
                  </vxe-button>
                  <template v-else>
                    <vxe-button
                      class="btn-in-cell btn-in-cell-primary"
                      @click="handleOnModify(row)"
                    >
                      {{ disp_modify }}
                    </vxe-button>
                    <!-- 有規則在用（或還不知道）時停用；停用時改用 btn-in-cell-disabled，
                         才會變灰並顯示禁止游標（btn-in-cell-danger 會用 !important 蓋掉灰色） -->
                    <vxe-button
                      class="btn-in-cell"
                      :class="[row.rules !== 0 ? 'btn-in-cell-disabled' : 'btn-in-cell-danger']"
                      @click="handleOnSingleDelete(row)"
                      :disabled="row.rules !== 0"
                    >
                      {{ disp_delete }}
                    </vxe-button>
                  </template>
                </div>
              </template>
            </vxe-table-column>
          </vxe-table>
        </div>

        <vxe-pager
          :layouts="[
            'PrevJump',
            'PrevPage',
            'Number',
            'NextPage',
            'NextJump',
            'FullJump',
            'Total',
          ]"
          :current-page="value_tablePage.currentPage"
          :page-size="value_tablePage.pageSize"
          :total="value_tablePage.totalResult"
          @page-change="handlePageChange"
        />
      </CCardBody>
    </CCard>
  </div>
</template>

<script>
import i18n from '@/i18n';
import { mapState } from 'vuex';
import TableObserver from '@/utils/TableObserver.vue';
import { fetchAllEventRules, countRulesUsingGroup } from '@/utils/eventRules';

export default {
  name: 'VideoDeviceGroups',
  mixins: [TableObserver],
  props: {
    onAdd: { type: Function },
    onDelete: { type: Function },
    onModify: { type: Function },
    onCheck: { type: Function },
    onGetItems: { type: Function },
  },
  data() {
    return {
      value_dataItemsToShow: [],
      value_allTableItems: [],

      value_tablePage: {
        currentPage: 1,
        pageSize: 5,
        totalResult: 0,
      },
      value_searchingFilter: '',
      // 全部事件規則；null 代表還沒抓到或抓失敗（不知道群組有沒有被規則用到，所以不能刪）
      value_rule_list: null,

      disp_header: i18n.formatter.format('NewVideoDeviceGroups'),
      disp_search: i18n.formatter.format('Search'),
      disp_add: i18n.formatter.format('Add'),
      disp_delete: i18n.formatter.format('Delete'),
      disp_modify: i18n.formatter.format('Modify'),

      disp_group: i18n.formatter.format('VideoDevicesGroup'),
      disp_videoDevices: i18n.formatter.format('Cameras'),
      disp_outputDevices: i18n.formatter.format('Tablets'),
      disp_rules: i18n.formatter.format('Rules'),
    };
  },

  computed: {
    ...mapState(['ellipsisMode']),
  },
  watch: {
    value_searchingFilter() {
      const self = this;
      self.value_tablePage.currentPage = 1;
      self.value_dataItemsToShow = self.generateFilteredData(
        this.value_allTableItems,
        this.value_searchingFilter,
      );
    },
  },
  mounted() {
    // 群組列表和規則同時抓；規則數量在 generateFilteredData 計算，
    // 兩邊不管誰先回來，loadRuleList 抓完都會重算一次，數字才會正確
    this.refreshTableItems();
    this.loadRuleList();
  },
  methods: {
    handlePageChange({ currentPage, pageSize }) {
      this.value_tablePage.currentPage = currentPage;
      this.value_tablePage.pageSize = pageSize;
      this.value_dataItemsToShow = this.generateFilteredData(
        this.value_allTableItems,
        this.value_searchingFilter,
      );
    },
    async loadRuleList() {
      this.value_rule_list = await fetchAllEventRules(this);
      if (this.value_rule_list === null) {
        this.$fire({
          title: this.$t('NetworkLoss'),
          text: '',
          type: 'error',
          timer: 3000,
          confirmButtonColor: '#20a8d8',
        });
      }
      this.value_dataItemsToShow = this.generateFilteredData(
        this.value_allTableItems,
        this.value_searchingFilter,
      );
    },
    // 系統預設的群組（uuid 0、1）不能修改或刪除
    isDefaultGroup(item) {
      return item.uuid === '0' || item.uuid === '1';
    },
    // 預設群組的 checkbox 停用，不能勾選（與人員群組的預設群組一致）
    checkboxSelectable({ row }) {
      return !this.isDefaultGroup(row);
    },
    // 有幾條規則用到這個群組；還不知道規則時回傳 null
    countRules(item) {
      return countRulesUsingGroup(this.value_rule_list, 'divice_groups', [item.uuid]);
    },
    // 有規則在用（或還不知道有沒有）的群組不能刪；不能刪時跳提示並回傳 false
    checkGroupsDeletable(list) {
      if (this.value_rule_list === null) {
        this.$fire({
          title: this.$t('NetworkLoss'),
          text: '',
          type: 'error',
          timer: 3000,
          confirmButtonColor: '#20a8d8',
        });
        return false;
      }
      const inUse = list.filter((item) => this.countRules(item) > 0);
      if (inUse.length > 0) {
        this.$fire({
          text: this.$t('GroupInUseByRulesCannotDelete', { groups: inUse.map((item) => item.name).join(', ') }),
          type: 'error',
          confirmButtonColor: '#20a8d8',
        });
        return false;
      }
      return true;
    },
    async refreshTableItems() {
      const self = this;
      const tableItems = await self.onGetItems();
      self.value_allTableItems = self.processFields(tableItems);
      self.value_dataItemsToShow = self.generateFilteredData(
        self.value_allTableItems,
        self.value_searchingFilter,
      );
    },
    processFields(sourceData) {
      const modifyFieldsData = sourceData.map((item) => {
        const modifiedItem = { ...item };

        modifiedItem.camera_count = modifiedItem.camera_uuid_list.length;
        modifiedItem.outputDevices = modifiedItem.tablet_uuid_list.length;
        return modifiedItem;
      });
      return modifyFieldsData;
    },
    generateFilteredData(sourceData, filter) {
      const self = this;
      // console.log(sourceData);

      const filteredItems = filter.length === 0
        ? sourceData
        : sourceData.filter((item) => (
          item.name.toLowerCase().indexOf(filter.toLowerCase()) > -1
        ));
      self.value_tablePage.totalResult = filteredItems.length;

      const sliceList = filteredItems.slice(
        (self.value_tablePage.currentPage - 1) * self.value_tablePage.pageSize,
        self.value_tablePage.currentPage * self.value_tablePage.pageSize,
      );

      sliceList.forEach((item, idx) => {
        const count = self.countRules(item);
        // 還不知道規則時顯示「-」，刪除按鈕也會停用（見 template 的 row.rules !== 0）
        sliceList[idx].rules = count === null ? '-' : count;
      });

      return Object.assign([], sliceList);
    },
    handleOnAdd() {
      this.onAdd(this.value_allTableItems);
    },
    handleOnModify(item) {
      this.onModify(item);
    },
    handleOnCheck(item) {
      if (this.onCheck) this.onCheck(item);
    },
    deleteItem(listToDel) {
      const self = this;

      self.onDelete(listToDel, (success) => {
        if (!success) return;

        const uuidsToDel = listToDel.map(({ uuid }) => uuid);
        self.value_allTableItems = self.value_allTableItems.filter((item) => !uuidsToDel.includes(item.uuid));

        self.value_dataItemsToShow = self.generateFilteredData(
          self.value_allTableItems,
          self.value_searchingFilter,
        );
      });
    },
    handleOnSingleDelete(item) {
      const self = this;

      if (!item || self.isDefaultGroup(item)) return;
      if (!self.checkGroupsDeletable([item])) return;
      self.deleteItem([item]);
    },
    handleOnMultipleDelete() {
      const self = this;
      // 預設群組不能刪，勾到也排除
      const list = this.$refs.mainTable.getCheckboxRecords().filter((item) => !self.isDefaultGroup(item));

      if (list.length === 0) return;
      if (!self.checkGroupsDeletable(list)) return;

      self.deleteItem(list);
    },
  },
};
</script>
