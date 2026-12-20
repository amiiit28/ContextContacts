import mongoose,{Schema,Types} from "mongoose";
export interface IFollowUp{contactId:Types.ObjectId;userId:Types.ObjectId;title:string;dueAt:Date;status:"pending"|"done"|"snoozed";nudgedAt?:Date}
const schema=new Schema<IFollowUp>({contactId:{type:Schema.Types.ObjectId,ref:"Contact",required:true,index:true},userId:{type:Schema.Types.ObjectId,ref:"User",required:true,index:true},title:{type:String,required:true},dueAt:{type:Date,required:true,index:true},status:{type:String,enum:["pending","done","snoozed"],default:"pending",index:true},nudgedAt:Date},{timestamps:true});
schema.index({userId:1,dueAt:1,status:1});
export const FollowUp=mongoose.models.FollowUp??mongoose.model<IFollowUp>("FollowUp",schema);
