import React from "react";
import { WmsSimpleMasterPage } from "../wms/WmsSimpleMasterPage";
import { tmsMasterConfigs } from "./tmsMasterConfigs";

export const VehicleTypesPage: React.FC = () => {
  return (
    <div className="freight-ui-standard">
      <WmsSimpleMasterPage config={tmsMasterConfigs.vehicleType} />
    </div>
  );
};
