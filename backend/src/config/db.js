import { connect, disconnect } from '../database/index.js';

const connectDB = async () => {
  return connect();
};

export { disconnect as disconnectDB };
export default connectDB;
