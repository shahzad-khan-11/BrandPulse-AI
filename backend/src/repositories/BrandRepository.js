import BaseRepository from './BaseRepository.js';
import Brand from '../models/Brand.js';
import { buildTenantScope } from '../utils/tenantScope.js';

class BrandRepository extends BaseRepository {
  constructor() {
    super(Brand);
  }

  async findByOrganization(orgId) {
    return this.find({ organization: orgId });
  }

  async findByUser(userId) {
    return this.find({ createdBy: userId });
  }

  async findForUser(user, extra = {}) {
    return this.find(buildTenantScope(user, extra));
  }

  async findOneForUser(user, extra = {}) {
    return this.findOne(buildTenantScope(user, extra));
  }
}

export default new BrandRepository();
